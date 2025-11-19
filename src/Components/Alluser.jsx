// src/pages/Chat.jsx
import React, { useEffect, useState, useRef } from "react";
import axios from "axios";
import io from "socket.io-client";

let socket;

function Chat() {
  const [users, setUsers] = useState([]);
  const [selectedUser, setSelectedUser] = useState(null);
  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState("");
  const [currentUser, setCurrentUser] = useState(null); // logged-in user
  
  // Video call states
  const [isInCall, setIsInCall] = useState(false);
  const [incomingCall, setIncomingCall] = useState(null);
  const [localStream, setLocalStream] = useState(null);
  const [remoteStream, setRemoteStream] = useState(null);
  
  // Video refs
  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);
  const peerConnectionRef = useRef(null);
  const currentRoomRef = useRef(null);

  // WebRTC configuration
  const iceServers = {
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' }
    ]
  };

  useEffect(() => {
    // connect socket
    socket = io("http://localhost:5000", {
      withCredentials: true, // ✅ cookie-based auth
    });

    // listen for incoming messages
    socket.on("receiveMessage", (data) => {
      console.log("Received message:", data); // Debug log
      setMessages((prev) => [...prev, { 
        ...data, 
        text: data.message || data.text // Handle both message formats
      }]);
    });

    // Video call event listeners
    socket.on("call-made", handleIncomingCall);
    socket.on("answer-made", handleCallAnswer);
    socket.on("ice-candidate", handleIceCandidate);
    socket.on("user-joined", handleUserJoined);

    // Debug logs for video call events
    socket.on("call-made", (data) => {
      console.log("Incoming call received:", data);
      handleIncomingCall(data);
    });

    socket.on("answer-made", (data) => {
      console.log("Call answer received:", data);
      handleCallAnswer(data);
    });

    socket.on("ice-candidate", (data) => {
      console.log("ICE candidate received:", data);
      handleIceCandidate(data);
    });

    return () => {
      cleanupCall();
      socket.disconnect();
    };
  }, []);

  // fetch all users + logged-in user
  useEffect(() => {
    const fetchUsers = async () => {
      try {
        const res = await axios.get("http://localhost:5000/api/auth/getusers", {
          withCredentials: true,
        });
        setUsers(res.data);

        const me = await axios.get("http://localhost:5000/api/auth/me", {
          withCredentials: true,
        });
        setCurrentUser(me.data);
      } catch (err) {
        console.error("Error fetching users:", err);
      }
    };

    fetchUsers();
  }, []);

  // select a user and join a private room
  const openChat = (user) => {
    setSelectedUser(user);
    setMessages([]);

    if (!currentUser) return;

    // always generate same room id for this pair
    const roomId =
      currentUser._id > user._id
        ? `${user._id}_${currentUser._id}`
        : `${currentUser._id}_${user._id}`;

    currentRoomRef.current = roomId;
    socket.emit("join-room", { roomId });
  };

  // send a message
  const sendMessage = (e) => {
    e.preventDefault();
    if (!newMessage.trim() || !selectedUser || !currentUser) return;

    const roomId =
      currentUser._id > selectedUser._id
        ? `${selectedUser._id}_${currentUser._id}`
        : `${currentUser._id}_${selectedUser._id}`;

    const msgObj = {
      roomId,
      message: newMessage, // Backend expects 'message' not 'text'
      text: newMessage,    // Keep text for UI display
      sender: { id: currentUser._id, name: currentUser.Fullname },
    };

    socket.emit("sendMessage", msgObj);
    setMessages((prev) => [...prev, { ...msgObj, self: true }]);
    setNewMessage("");
  };

  // Video calling functions
  const initializePeerConnection = () => {
    const peerConnection = new RTCPeerConnection(iceServers);
    
    peerConnection.onicecandidate = (event) => {
      if (event.candidate && currentRoomRef.current) {
        socket.emit("ice-candidate", {
          roomId: currentRoomRef.current,
          candidate: event.candidate
        });
      }
    };

    peerConnection.ontrack = (event) => {
      setRemoteStream(event.streams[0]);
    };

    return peerConnection;
  };

  const startVideoCall = async () => {
    if (!selectedUser || !currentRoomRef.current) return;

    try {
      // Get user media
      const stream = await navigator.mediaDevices.getUserMedia({
        video: true,
        audio: true
      });
      
      setLocalStream(stream);
      setIsInCall(true);

      // Initialize peer connection
      peerConnectionRef.current = initializePeerConnection();
      
      // Add stream to peer connection
      stream.getTracks().forEach(track => {
        peerConnectionRef.current.addTrack(track, stream);
      });

      // Create and send offer
      const offer = await peerConnectionRef.current.createOffer();
      await peerConnectionRef.current.setLocalDescription(offer);
      
      socket.emit("call-user", {
        roomId: currentRoomRef.current,
        offer: offer
      });

    } catch (error) {
      console.error("Error starting video call:", error);
      alert("Failed to start video call. Please check camera/microphone permissions.");
    }
  };

  const handleIncomingCall = async ({ from, fromUser, offer }) => {
    setIncomingCall({ from, fromUser, offer });
  };

  const acceptCall = async () => {
    if (!incomingCall) return;

    try {
      // Get user media
      const stream = await navigator.mediaDevices.getUserMedia({
        video: true,
        audio: true
      });
      
      setLocalStream(stream);
      setIsInCall(true);
      setIncomingCall(null);

      // Initialize peer connection
      peerConnectionRef.current = initializePeerConnection();
      
      // Add stream to peer connection
      stream.getTracks().forEach(track => {
        peerConnectionRef.current.addTrack(track, stream);
      });

      // Set remote description and create answer
      await peerConnectionRef.current.setRemoteDescription(incomingCall.offer);
      const answer = await peerConnectionRef.current.createAnswer();
      await peerConnectionRef.current.setLocalDescription(answer);
      
      socket.emit("make-answer", {
        roomId: currentRoomRef.current,
        answer: answer
      });

    } catch (error) {
      console.error("Error accepting call:", error);
      alert("Failed to accept call. Please check camera/microphone permissions.");
      setIncomingCall(null);
    }
  };

  const rejectCall = () => {
    setIncomingCall(null);
  };

  const handleCallAnswer = async ({ answer }) => {
    if (peerConnectionRef.current) {
      await peerConnectionRef.current.setRemoteDescription(answer);
    }
  };

  const handleIceCandidate = async ({ candidate }) => {
    if (peerConnectionRef.current) {
      await peerConnectionRef.current.addIceCandidate(candidate);
    }
  };

  const handleUserJoined = ({ socketId, userId, userEmail, userName }) => {
    console.log("User joined:", { socketId, userId, userEmail, userName });
  };

  const endCall = () => {
    cleanupCall();
    setIsInCall(false);
  };

  const cleanupCall = () => {
    if (localStream) {
      localStream.getTracks().forEach(track => track.stop());
      setLocalStream(null);
    }
    
    if (peerConnectionRef.current) {
      peerConnectionRef.current.close();
      peerConnectionRef.current = null;
    }
    
    setRemoteStream(null);
  };

  // Update video elements when streams change
  useEffect(() => {
    if (localVideoRef.current && localStream) {
      localVideoRef.current.srcObject = localStream;
    }
  }, [localStream]);

  useEffect(() => {
    if (remoteVideoRef.current && remoteStream) {
      remoteVideoRef.current.srcObject = remoteStream;
    }
  }, [remoteStream]);

  return (
    <div className="flex h-screen">
      {/* Left Sidebar */}
      <div className="w-1/3 border-r bg-gray-100 overflow-y-auto">
        <h2 className="p-4 text-lg font-bold border-b">All Users</h2>
        <ul>
          {users
            .filter((u) => currentUser && u._id !== currentUser._id)
            .map((user) => (
              <li
                key={user._id}
                onClick={() => openChat(user)}
                className={`flex items-center gap-3 p-3 cursor-pointer hover:bg-gray-200 ${
                  selectedUser?._id === user._id ? "bg-gray-300" : ""
                }`}
              >
                <img
                  src="https://avatar.iran.liara.run/public/90"
                  alt={user.Fullname}
                  className="w-10 h-10 rounded-full"
                />
                <span>{user.Fullname}</span>
              </li>
            ))}
        </ul>
      </div>

      {/* Chat Section */}
      <div className="w-2/3 flex flex-col">
        {selectedUser ? (
          <>
            {/* Header */}
            <div className="flex items-center justify-between p-4 border-b bg-white">
              <div className="flex items-center gap-3">
                <img
                  src="https://avatar.iran.liara.run/public/90"
                  alt={selectedUser.Fullname}
                  className="w-10 h-10 rounded-full"
                />
                <h2 className="font-semibold">{selectedUser.Fullname}</h2>
              </div>
              
              {/* Video call controls */}
              <div className="flex gap-2">
                {!isInCall ? (
                  <button
                    onClick={startVideoCall}
                    className="bg-green-500 text-white px-4 py-2 rounded hover:bg-green-600 font-semibold"
                  >
                    📹 Video Call
                  </button>
                ) : (
                  <button
                    onClick={endCall}
                    className="bg-red-500 text-white px-4 py-2 rounded hover:bg-red-600 font-semibold"
                  >
                    ❌ End Call
                  </button>
                )}
              </div>
            </div>

            {/* Video Call Area */}
            {isInCall && (
              <div className="relative bg-black" style={{ height: '300px' }}>
                {/* Remote video (main) */}
                <video
                  ref={remoteVideoRef}
                  autoPlay
                  playsInline
                  className="w-full h-full object-cover"
                />
                
                {/* Local video (small overlay) */}
                <video
                  ref={localVideoRef}
                  autoPlay
                  playsInline
                  muted
                  className="absolute top-4 right-4 w-32 h-24 object-cover rounded border-2 border-white"
                />
                
                {/* Call controls overlay */}
                <div className="absolute bottom-4 left-1/2 transform -translate-x-1/2">
                  <button
                    onClick={endCall}
                    className="bg-red-500 text-white px-6 py-2 rounded-full hover:bg-red-600"
                  >
                    End Call
                  </button>
                </div>
              </div>
            )}

            {/* Messages */}
            <div className={`flex-1 p-4 overflow-y-auto bg-gray-50 ${isInCall ? 'max-h-64' : ''}`}>
              {messages.map((msg, i) => (
                <div
                  key={i}
                  className={`mb-2 flex ${
                    msg.self ||
                    msg.sender?.id === currentUser?._id
                      ? "justify-end"
                      : "justify-start"
                  }`}
                >
                  <div
                    className={`px-3 py-2 rounded-lg ${
                      msg.self ||
                      msg.sender?.id === currentUser?._id
                        ? "bg-blue-500 text-white"
                        : "bg-gray-300 text-black"
                    }`}
                  >
                    {!msg.self &&
                      msg.sender?.id !== currentUser?._id && (
                        <div className="text-xs text-gray-700 mb-1">
                          {msg.sender?.name}
                        </div>
                      )}
                    {msg.text}
                  </div>
                </div>
              ))}
            </div>

            {/* Input */}
            <form onSubmit={sendMessage} className="p-3 border-t flex gap-2">
              <input
                type="text"
                value={newMessage}
                onChange={(e) => setNewMessage(e.target.value)}
                placeholder="Type a message..."
                className="flex-1 border rounded px-3 py-2"
              />
              <button
                type="submit"
                className="bg-blue-500 text-white px-4 py-2 rounded"
              >
                Send
              </button>
            </form>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center text-gray-500">
            Select a user to start chatting
          </div>
        )}
      </div>

      {/* Incoming Call Modal */}
      {incomingCall && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white p-6 rounded-lg shadow-xl">
            <div className="text-center">
              <div className="mb-4">
                <img
                  src="https://avatar.iran.liara.run/public/90"
                  alt={incomingCall.fromUser.name}
                  className="w-20 h-20 rounded-full mx-auto mb-2"
                />
                <h3 className="text-lg font-semibold">
                  Incoming video call from {incomingCall.fromUser.name}
                </h3>
              </div>
              <div className="flex gap-4 justify-center">
                <button
                  onClick={acceptCall}
                  className="bg-green-500 text-white px-6 py-2 rounded hover:bg-green-600"
                >
                  📹 Accept
                </button>
                <button
                  onClick={rejectCall}
                  className="bg-red-500 text-white px-6 py-2 rounded hover:bg-red-600"
                >
                  ❌ Reject
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Chat;