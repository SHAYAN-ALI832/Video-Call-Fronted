import React, { useEffect, useRef, useState } from "react";
import io from "socket.io-client";

const socket = io("http://localhost:5000");

export default function VideoChat() {
  const [roomId, setRoomId] = useState("");
  const [myRoomId, setMyRoomId] = useState("");
  const [inRoom, setInRoom] = useState(false);
  const [isCallActive, setIsCallActive] = useState(false);
  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);
  const pc = useRef(null);
  const localStream = useRef(null);

  useEffect(() => {
    socket.on("room-created", ({ roomId }) => {
      setMyRoomId(roomId);
      setInRoom(true);
      initializeMedia();
    });

    socket.on("room-not-found", () => {
      alert("❌ Room does not exist!");
    });

    socket.on("user-joined", ({ socketId }) => {
      console.log("New user joined:", socketId);
      // Room creator should initiate the call
      if (myRoomId && localStream.current) {
        setTimeout(() => startCall(), 1000); // Small delay to ensure both users are ready
      }
    });

    socket.on("call-made", async ({ offer }) => {
      try {
        console.log("Call received, creating peer connection...");
        if (!pc.current) createPeerConnection();
        await pc.current.setRemoteDescription(new RTCSessionDescription(offer));
        const answer = await pc.current.createAnswer();
        await pc.current.setLocalDescription(answer);
        socket.emit("make-answer", { roomId: myRoomId || roomId, answer });
        setIsCallActive(true);
        console.log("Answer sent successfully");
      } catch (error) {
        console.error("Error handling call:", error);
      }
    });

    socket.on("answer-made", async ({ answer }) => {
      try {
        await pc.current.setRemoteDescription(new RTCSessionDescription(answer));
        setIsCallActive(true);
      } catch (error) {
        console.error("Error handling answer:", error);
      }
    });

    socket.on("ice-candidate", async ({ candidate }) => {
      try {
        if (pc.current && pc.current.remoteDescription) {
          await pc.current.addIceCandidate(new RTCIceCandidate(candidate));
        }
      } catch (error) {
        console.error("Error adding ICE candidate:", error);
      }
    });

    socket.on("call-ended", () => {
      endCall();
    });

    socket.on("user-left", () => {
      endCall();
    });

    return () => {
      socket.off();
      cleanup();
    };
  }, [roomId, myRoomId]);

  const createPeerConnection = () => {
    // Add STUN servers for better connectivity
    pc.current = new RTCPeerConnection({
      iceServers: [
        { urls: "stun:stun.l.google.com:19302" },
        { urls: "stun:stun1.l.google.com:19302" }
      ]
    });

    pc.current.onicecandidate = (event) => {
      if (event.candidate) {
        socket.emit("ice-candidate", {
          roomId: myRoomId || roomId,
          candidate: event.candidate,
        });
      }
    };

    pc.current.ontrack = (event) => {
      console.log("Remote track received:", event.streams[0]);
      if (remoteVideoRef.current) {
        remoteVideoRef.current.srcObject = event.streams[0];
      }
    };

    pc.current.onconnectionstatechange = () => {
      console.log("Connection state:", pc.current.connectionState);
    };

    // Add local stream tracks to peer connection
    if (localStream.current) {
      localStream.current.getTracks().forEach((track) => {
        pc.current.addTrack(track, localStream.current);
      });
    }
  };

  const initializeMedia = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: true, 
        audio: true 
      });
      localStream.current = stream;
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = stream;
      }
    } catch (error) {
      console.error("Error accessing media:", error);
      alert("❌ Could not access camera/microphone. Please check permissions.");
    }
  };

  const createRoom = () => {
    socket.emit("create-room");
  };

  const joinRoom = () => {
    if (roomId) {
      socket.emit("join-room", { roomId });
      setInRoom(true);
      initializeMedia();
    }
  };

  const startCall = async () => {
    try {
      if (!pc.current) createPeerConnection();
      const offer = await pc.current.createOffer();
      await pc.current.setLocalDescription(offer);
      socket.emit("call-user", { roomId: myRoomId || roomId, offer });
    } catch (error) {
      console.error("Error starting call:", error);
    }
  };

  const endCall = () => {
    // Close peer connection
    if (pc.current) {
      pc.current.close();
      pc.current = null;
    }

    // Clear remote video
    if (remoteVideoRef.current) {
      remoteVideoRef.current.srcObject = null;
    }

    // Stop local stream
    if (localStream.current) {
      localStream.current.getTracks().forEach(track => track.stop());
      localStream.current = null;
    }

    // Clear local video
    if (localVideoRef.current) {
      localVideoRef.current.srcObject = null;
    }

    // Reset state
    setIsCallActive(false);
    setInRoom(false);
    setMyRoomId("");
    setRoomId("");

    // Notify other user
    socket.emit("end-call", { roomId: myRoomId || roomId });
  };

  const cleanup = () => {
    if (localStream.current) {
      localStream.current.getTracks().forEach(track => track.stop());
    }
    if (pc.current) {
      pc.current.close();
    }
  };

  return (
    <div className="p-4 max-w-4xl mx-auto">
      <h1 className="text-2xl font-bold mb-4 text-center">Video Chat App</h1>
      
      {!inRoom ? (
        <div className="space-y-4 text-center">
          <button
            onClick={createRoom}
            className="px-6 py-3 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors"
          >
            Create Room
          </button>
          
          <div className="flex gap-2 justify-center items-center">
            <input
              type="text"
              placeholder="Enter Room ID"
              value={roomId}
              onChange={(e) => setRoomId(e.target.value)}
              className="border border-gray-300 px-3 py-2 rounded-lg focus:outline-none focus:border-blue-500"
            />
            <button
              onClick={joinRoom}
              className="px-6 py-2 bg-green-500 text-white rounded-lg hover:bg-green-600 transition-colors"
            >
              Join Room
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {myRoomId && (
            <div className="text-center p-3 bg-gray-100 rounded-lg">
              <p className="font-mono text-sm">
                ✅ Share this Room ID: <span className="font-bold text-blue-600">{myRoomId}</span>
              </p>
            </div>
          )}
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <h3 className="text-lg font-semibold text-center">You</h3>
              <video 
                ref={localVideoRef} 
                autoPlay 
                playsInline 
                muted 
                className="w-full h-64 bg-black rounded-lg border-2 border-blue-500" 
              />
            </div>
            
            <div className="space-y-2">
              <h3 className="text-lg font-semibold text-center">Remote User</h3>
              <video 
                ref={remoteVideoRef} 
                autoPlay 
                playsInline 
                className="w-full h-64 bg-black rounded-lg border-2 border-green-500" 
              />
            </div>
          </div>

          <div className="flex justify-center gap-4 mt-6">
            <button
              onClick={endCall}
              className="px-6 py-3 bg-red-500 text-white rounded-lg hover:bg-red-600 transition-colors font-semibold"
            >
              🔴 End Call
            </button>
          </div>

          {isCallActive && (
            <div className="text-center text-green-600 font-semibold">
              📞 Call is active
            </div>
          )}
        </div>
      )}
    </div>
  );
}