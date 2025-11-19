// src/pages/Chat.jsx
import React, { useEffect, useState } from "react";
import io from "socket.io-client";

let socket;

function Chat() {
  const [message, setMessage] = useState("");
  const [messages, setMessages] = useState([]);
  const [roomId, setRoomId] = useState(""); // For joining/creating room
  const [joined, setJoined] = useState(false);

  useEffect(() => {
    // connect to backend socket server
    socket = io("http://localhost:5000", {
      withCredentials: true, // important for cookie-based auth
    });

    // Listen for incoming messages
    socket.on("receiveMessage", (data) => {
      setMessages((prev) => [...prev, data]);
    });

    // When room is created
    socket.on("room-created", ({ roomId }) => {
      setRoomId(roomId);
      setJoined(true);
    });

    // When another user joins
    socket.on("user-joined", (data) => {
      setMessages((prev) => [
        ...prev,
        { system: true, text: `${data.userName} joined the room` },
      ]);
    });

    return () => {
      socket.disconnect();
    };
  }, []);

  // create a new room
  const createRoom = () => {
    socket.emit("create-room");
  };

  // join an existing room
  const joinRoom = () => {
    if (roomId.trim()) {
      socket.emit("join-room", { roomId });
      setJoined(true);
    }
  };

  // send message to server
  const sendMessage = (e) => {
    e.preventDefault();
    if (message.trim()) {
      const msgObj = { roomId, message };
      socket.emit("sendMessage", msgObj); // ✅ matches backend
      setMessages((prev) => [...prev, { text: message, self: true }]); // add locally
      setMessage("");
    }
  };

  return (
    <div className="flex flex-col h-screen items-center justify-center bg-gray-100 p-4">
      <div className="w-full max-w-md bg-white rounded-lg shadow-lg flex flex-col h-[600px]">
        {/* Room controls */}
        {!joined ? (
          <div className="p-4 border-b flex gap-2">
            <button
              onClick={createRoom}
              className="px-4 py-2 bg-green-600 text-white rounded"
            >
              Create Room
            </button>
            <input
              type="text"
              value={roomId}
              onChange={(e) => setRoomId(e.target.value)}
              placeholder="Enter Room ID"
              className="flex-1 p-2 border rounded"
            />
            <button
              onClick={joinRoom}
              className="px-4 py-2 bg-blue-600 text-white rounded"
            >
              Join
            </button>
          </div>
        ) : (
          <div className="p-2 text-sm text-gray-600 border-b">
            Room: <span className="font-mono">{roomId}</span>
          </div>
        )}

        {/* Chat messages */}
        <div className="flex-1 overflow-y-auto p-4 space-y-2">
          {messages.map((msg, i) => (
            <div
              key={i}
              className={`p-2 rounded-lg max-w-xs ${
                msg.system
                  ? "bg-yellow-200 text-center mx-auto text-sm"
                  : msg.self
                  ? "bg-blue-500 text-white self-end ml-auto"
                  : "bg-gray-200 text-black self-start mr-auto"
              }`}
            >
              {msg.system ? (
                msg.text
              ) : (
                <>
                  {!msg.self && (
                    <div className="text-xs text-gray-600 mb-1">
                      {msg.sender?.name || msg.sender?.email || "Unknown"}
                    </div>
                  )}
                  {msg.text || msg.message}
                </>
              )}
            </div>
          ))}
        </div>

        {/* Input field */}
        {joined && (
          <form onSubmit={sendMessage} className="flex border-t">
            <input
              type="text"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Type your message..."
              className="flex-1 p-2 outline-none"
            />
            <button
              type="submit"
              className="px-4 py-2 bg-blue-600 text-white rounded-r"
            >
              Send
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

export default Chat;
