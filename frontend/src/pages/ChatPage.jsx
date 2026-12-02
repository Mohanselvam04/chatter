import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import { chatApi, mediaApi } from '../services/api';
import { socket } from '../services/socket';
import ChatSidebar from '../components/chat/ChatSidebar';
import ChatHeader from '../components/chat/ChatHeader';
import MessageList from '../components/chat/MessageList';
import MessageInput from '../components/chat/MessageInput';
import CreateRoomModal from '../components/chat/CreateRoomModal';
import MediaLightbox from '../components/chat/MediaLightbox';
import CallModal from '../components/chat/CallModal';
import StatusBadge from '../components/ui/StatusBadge';
import { Send } from 'lucide-react';

const ICE_SERVERS = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' }
  ]
};

// Pleasant audio chime via Web Audio API
function playIncomingChime() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const gain = ctx.createGain();

    osc1.type = 'sine';
    osc2.type = 'triangle';

    const now = ctx.currentTime;
    osc1.frequency.setValueAtTime(739.99, now);
    osc1.frequency.exponentialRampToValueAtTime(987.77, now + 0.12);

    osc2.frequency.setValueAtTime(369.99, now);
    osc2.frequency.exponentialRampToValueAtTime(493.88, now + 0.12);

    gain.gain.setValueAtTime(0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);

    osc1.connect(gain);
    osc2.connect(gain);
    gain.connect(ctx.destination);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 0.36);
    osc2.stop(now + 0.36);
  } catch (_e) {}
}

function playRingTone() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    const now = ctx.currentTime;
    osc.frequency.setValueAtTime(440, now);
    osc.frequency.setValueAtTime(523.25, now + 0.18);
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.46);
  } catch (_e) {}
}

export default function ChatPage() {
  const { user } = useAuth();
  const [rooms, setRooms] = useState([]);
  const [activeRoom, setActiveRoom] = useState(null);
  const [messages, setMessages] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const [typingUser, setTypingUser] = useState(null);
  const [selfDestructSec, setSelfDestructSec] = useState(0);
  const [incomingNotification, setIncomingNotification] = useState(null);

  // Modals
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [lightboxMedia, setLightboxMedia] = useState(null);

  // WebRTC Call State
  const [incomingCall, setIncomingCall] = useState(null);
  const [callState, setCallState] = useState(null);
  const [localStream, setLocalStream] = useState(null);
  const [remoteStream, setRemoteStream] = useState(null);
  const [isMuted, setIsMuted] = useState(false);
  const [isCameraOff, setIsCameraOff] = useState(false);
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const [callNotice, setCallNotice] = useState('');

  const pcRef = useRef(null);
  const localStreamRef = useRef(null);
  const screenStreamRef = useRef(null);
  const pendingCandidatesRef = useRef([]);
  const ringIntervalRef = useRef(null);
  const callStateRef = useRef(null);
  const incomingCallRef = useRef(null);

  useEffect(() => {
    callStateRef.current = callState;
  }, [callState]);

  useEffect(() => {
    incomingCallRef.current = incomingCall;
  }, [incomingCall]);

  const stopRingToneLoop = () => {
    if (ringIntervalRef.current) {
      clearInterval(ringIntervalRef.current);
      ringIntervalRef.current = null;
    }
  };

  const startRingToneLoop = () => {
    stopRingToneLoop();
    playRingTone();
    ringIntervalRef.current = setInterval(playRingTone, 1600);
  };

  const cleanupCall = () => {
    stopRingToneLoop();
    if (pcRef.current) {
      try {
        pcRef.current.close();
      } catch (_e) {}
      pcRef.current = null;
    }
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }
    if (screenStreamRef.current) {
      screenStreamRef.current.getTracks().forEach((t) => t.stop());
      screenStreamRef.current = null;
    }
    pendingCandidatesRef.current = [];
    setLocalStream(null);
    setRemoteStream(null);
    setCallState(null);
    setIncomingCall(null);
    setIsMuted(false);
    setIsCameraOff(false);
    setIsScreenSharing(false);
  };

  const getMediaWithFallback = async (wantVideo) => {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw new Error('Camera/Microphone access requires HTTPS or localhost.');
    }
    try {
      return await navigator.mediaDevices.getUserMedia({ audio: true, video: wantVideo });
    } catch (_err) {
      // Fallback to audio-only if video camera is unavailable
      return await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
    }
  };

  const createPeerConnection = (peerUsername, chatId, stream) => {
    if (pcRef.current) {
      try {
        pcRef.current.close();
      } catch (_e) {}
    }

    const pc = new RTCPeerConnection(ICE_SERVERS);
    pcRef.current = pc;

    if (stream) {
      stream.getTracks().forEach((track) => {
        pc.addTrack(track, stream);
      });
    }

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        socket.emit('webrtc_ice_candidate', {
          targetUsername: peerUsername,
          chatId,
          candidate: event.candidate
        });
      }
    };

    pc.ontrack = (event) => {
      const inboundStream = event.streams?.[0] || new MediaStream([event.track]);
      setRemoteStream(inboundStream);
      setCallState((prev) => (prev ? { ...prev, status: 'connected' } : prev));
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'connected') {
        setCallState((prev) => (prev ? { ...prev, status: 'connected' } : prev));
      } else if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
        cleanupCall();
      }
    };

    return pc;
  };

  const flushPendingCandidates = async (pc) => {
    const queue = [...pendingCandidatesRef.current];
    pendingCandidatesRef.current = [];
    for (const candidate of queue) {
      try {
        await pc.addIceCandidate(new RTCIceCandidate(candidate));
      } catch (_e) {}
    }
  };

  // 1. Load rooms, connect personal socket channel, and register notification & call listeners
  useEffect(() => {
    async function loadRooms() {
      try {
        const data = await chatApi.getRooms(user?.username);
        setRooms(data);
        if (data.length > 0 && !activeRoom) {
          setActiveRoom(data[0]);
        }
      } catch (err) {
        console.error('[Chatter] Failed to load rooms:', err);
      }
    }
    loadRooms();

    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission().catch(() => null);
    }

    if (user?.username) {
      socket.connect();
      socket.emit('register_user', user.username);
    }

    const handleIncomingNotification = (notif) => {
      playIncomingChime();
      setIncomingNotification(notif);
      setTimeout(() => {
        setIncomingNotification((curr) => (curr?.timestamp === notif.timestamp ? null : curr));
      }, 5000);

      if ('Notification' in window && Notification.permission === 'granted' && document.hidden) {
        try {
          new Notification(`Chatter • ${notif.senderName}`, {
            body: notif.content,
            icon: '/favicon.ico'
          });
        } catch (_nErr) {}
      }
    };

    const handleIncomingCall = (data) => {
      if (!data || data.callerUsername?.toLowerCase() === user?.username?.toLowerCase()) return;
      if (callStateRef.current || incomingCallRef.current) {
        socket.emit('call_rejected', {
          targetUsername: data.callerUsername,
          chatId: data.chatId,
          reason: 'busy'
        });
        return;
      }
      setIncomingCall(data);
      startRingToneLoop();
    };

    const handleCallAccepted = async (data) => {
      stopRingToneLoop();
      const currentCall = callStateRef.current;
      if (!currentCall) return;

      const peer = data.acceptorUsername || currentCall.peerUsername;
      setCallState((prev) => (prev ? { ...prev, status: 'connecting', peerUsername: peer } : prev));

      try {
        const pc = createPeerConnection(peer, currentCall.chatId, localStreamRef.current);
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        socket.emit('webrtc_offer', {
          targetUsername: peer,
          chatId: currentCall.chatId,
          callerUsername: user?.username,
          offer
        });
      } catch (err) {
        console.error('[Call] Offer creation failed:', err);
        cleanupCall();
      }
    };

    const handleCallRejected = (data) => {
      cleanupCall();
      setCallNotice(data?.reason === 'busy' ? 'User is currently in another call.' : 'Call was declined.');
      setTimeout(() => setCallNotice(''), 3500);
    };

    const handleCallEnded = () => {
      cleanupCall();
    };

    const handleWebRTCOffer = async (data) => {
      const currentCall = callStateRef.current;
      const peer = data.callerUsername || currentCall?.peerUsername;
      try {
        let pc = pcRef.current;
        if (!pc) {
          pc = createPeerConnection(peer, data.chatId, localStreamRef.current);
        }
        await pc.setRemoteDescription(new RTCSessionDescription(data.offer));
        await flushPendingCandidates(pc);
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        socket.emit('webrtc_answer', {
          targetUsername: peer,
          chatId: data.chatId,
          answer
        });
        setCallState((prev) => (prev ? { ...prev, status: 'connected' } : prev));
      } catch (err) {
        console.error('[Call] Offer handling failed:', err);
        cleanupCall();
      }
    };

    const handleWebRTCAnswer = async (data) => {
      try {
        const pc = pcRef.current;
        if (!pc) return;
        await pc.setRemoteDescription(new RTCSessionDescription(data.answer));
        await flushPendingCandidates(pc);
        setCallState((prev) => (prev ? { ...prev, status: 'connected' } : prev));
      } catch (err) {
        console.error('[Call] Answer handling failed:', err);
      }
    };

    const handleWebRTCIceCandidate = async (data) => {
      if (!data?.candidate) return;
      const pc = pcRef.current;
      if (pc && pc.remoteDescription) {
        try {
          await pc.addIceCandidate(new RTCIceCandidate(data.candidate));
        } catch (_e) {}
      } else {
        pendingCandidatesRef.current.push(data.candidate);
      }
    };

    socket.on('incoming_notification', handleIncomingNotification);
    socket.on('incoming_call', handleIncomingCall);
    socket.on('call_accepted', handleCallAccepted);
    socket.on('call_rejected', handleCallRejected);
    socket.on('call_ended', handleCallEnded);
    socket.on('webrtc_offer', handleWebRTCOffer);
    socket.on('webrtc_answer', handleWebRTCAnswer);
    socket.on('webrtc_ice_candidate', handleWebRTCIceCandidate);

    return () => {
      socket.off('incoming_notification', handleIncomingNotification);
      socket.off('incoming_call', handleIncomingCall);
      socket.off('call_accepted', handleCallAccepted);
      socket.off('call_rejected', handleCallRejected);
      socket.off('call_ended', handleCallEnded);
      socket.off('webrtc_offer', handleWebRTCOffer);
      socket.off('webrtc_answer', handleWebRTCAnswer);
      socket.off('webrtc_ice_candidate', handleWebRTCIceCandidate);
      cleanupCall();
    };
  }, [user?.username]);

  // 2. Fetch real messages whenever active room changes & listen for messages
  useEffect(() => {
    if (!activeRoom) return;
    const roomId = activeRoom._id || activeRoom.id;

    async function loadMessages() {
      try {
        const msgs = await chatApi.getMessages(roomId);
        setMessages(msgs);
      } catch (err) {
        console.error('[Chatter] Failed to load messages:', err);
      }
    }
    loadMessages();

    socket.connect();
    socket.emit('join_room', roomId);

    const handleReceiveMessage = (msg) => {
      if (msg.chatId === roomId) {
        setMessages((prev) => {
          // Deduplicate so no message ever renders twice
          if (msg.clientMsgId && prev.some((m) => m.clientMsgId === msg.clientMsgId)) {
            return prev;
          }
          if (msg._id && prev.some((m) => (m._id || m.id) === msg._id)) {
            return prev;
          }
          return [...prev, msg];
        });

        if (
          user &&
          msg.senderId !== (user._id || user.id) &&
          msg.senderUsername !== user.username
        ) {
          playIncomingChime();
        }
      }

      // Keep sidebar last message snippet fresh
      setRooms((prev) =>
        prev.map((r) =>
          (r._id || r.id) === msg.chatId
            ? {
                ...r,
                lastMessage: {
                  content:
                    msg.content ||
                    (msg.mediaType === 'image' ? '📷 Photo' : msg.mediaType === 'video' ? '🎥 Video' : '📎 File'),
                  senderName: msg.senderName,
                  mediaType: msg.mediaType || 'text',
                  timestamp: msg.createdAt || new Date().toISOString()
                }
              }
            : r
        )
      );
    };

    const handleTyping = ({ chatId, user: u, isTyping }) => {
      if (chatId === roomId && isTyping) {
        setTypingUser(u);
        setTimeout(() => setTypingUser(null), 2500);
      }
    };

    socket.on('receive_message', handleReceiveMessage);
    socket.on('user_typing', handleTyping);

    return () => {
      socket.off('receive_message', handleReceiveMessage);
      socket.off('user_typing', handleTyping);
    };
  }, [activeRoom, user]);

  // 3. Send Message (Single socket path -> no duplicate sends!)
  const handleSendMessage = async (msgPayload) => {
    if (!activeRoom || !user) return;
    const roomId = activeRoom._id || activeRoom.id;
    const clientMsgId = `msg_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;

    const payload = {
      clientMsgId,
      chatId: roomId,
      senderId: user._id || user.id,
      senderUsername: user.username,
      senderName: user.displayName || user.name || user.username,
      content: msgPayload.content || '',
      mediaType: msgPayload.mediaType || 'text',
      mediaUrl: msgPayload.mediaUrl || '',
      fileMeta: msgPayload.fileMeta || {},
      selfDestructSec: selfDestructSec > 0 ? selfDestructSec : 0,
      status: 'delivered',
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    if (socket.connected) {
      // Socket handler broadcasts once to room (including sender) and persists automatically
      socket.emit('send_message', payload);
    } else {
      try {
        const createdMsg = await chatApi.sendMessage(roomId, payload);
        setMessages((prev) => [...prev, createdMsg]);
      } catch (_err) {
        setMessages((prev) => [...prev, payload]);
      }
    }
  };

  const handleUploadMedia = async (file) => {
    return await mediaApi.uploadMedia(file);
  };

  const handleRoomCreated = (newRoom) => {
    setRooms((prev) => {
      const exists = prev.some((r) => (r._id || r.id) === (newRoom._id || newRoom.id));
      if (exists) return prev;
      return [newRoom, ...prev];
    });
    setActiveRoom(newRoom);
  };

  // 4. Start Outgoing Audio or Video Call over Network
  const startCall = async (callType) => {
    if (!activeRoom || !user) return;
    const roomId = activeRoom._id || activeRoom.id;

    let targetUsername = null;
    let peerName = activeRoom.name;
    if (!activeRoom.isGroup && Array.isArray(activeRoom.members)) {
      const other = activeRoom.members.find(
        (m) => String(m).toLowerCase() !== String(user.username).toLowerCase()
      );
      if (other) {
        targetUsername = other;
        peerName = `@${other}`;
      }
    }

    try {
      const stream = await getMediaWithFallback(callType === 'video');
      localStreamRef.current = stream;
      setLocalStream(stream);
      setIsMuted(false);
      setIsCameraOff(stream.getVideoTracks().length === 0);

      const callId = `call_${Date.now()}`;
      setCallState({
        callId,
        direction: 'outgoing',
        status: 'ringing',
        callType,
        peerUsername: targetUsername,
        peerName,
        chatId: roomId
      });

      startRingToneLoop();

      socket.emit('call_user', {
        callId,
        chatId: roomId,
        callerUsername: user.username,
        callerName: user.displayName || user.name || user.username,
        targetUsername,
        callType
      });
    } catch (err) {
      setCallNotice(err.message || 'Please allow microphone/camera permissions to make a call.');
      setTimeout(() => setCallNotice(''), 4000);
    }
  };

  const acceptIncomingCall = async () => {
    const call = incomingCall;
    if (!call || !user) return;
    stopRingToneLoop();

    try {
      const stream = await getMediaWithFallback(call.callType === 'video');
      localStreamRef.current = stream;
      setLocalStream(stream);
      setIsMuted(false);
      setIsCameraOff(stream.getVideoTracks().length === 0);

      createPeerConnection(call.callerUsername, call.chatId, stream);

      setCallState({
        callId: call.callId,
        direction: 'incoming',
        status: 'connecting',
        callType: call.callType,
        peerUsername: call.callerUsername,
        peerName: call.callerName || `@${call.callerUsername}`,
        chatId: call.chatId
      });
      setIncomingCall(null);

      socket.emit('call_accepted', {
        callId: call.callId,
        chatId: call.chatId,
        targetUsername: call.callerUsername,
        acceptorUsername: user.username
      });
    } catch (err) {
      setCallNotice(err.message || 'Unable to access microphone/camera.');
      setTimeout(() => setCallNotice(''), 4000);
      rejectIncomingCall();
    }
  };

  const rejectIncomingCall = () => {
    if (incomingCall) {
      socket.emit('call_rejected', {
        callId: incomingCall.callId,
        targetUsername: incomingCall.callerUsername,
        chatId: incomingCall.chatId,
        reason: 'declined'
      });
    }
    cleanupCall();
  };

  const endActiveCall = () => {
    if (callState) {
      socket.emit('end_call', {
        callId: callState.callId,
        targetUsername: callState.peerUsername,
        chatId: callState.chatId
      });
    }
    cleanupCall();
  };

  const toggleMute = () => {
    const stream = localStreamRef.current;
    if (!stream) return;
    const nextMuted = !isMuted;
    stream.getAudioTracks().forEach((t) => {
      t.enabled = !nextMuted;
    });
    setIsMuted(nextMuted);
  };

  const toggleCamera = async () => {
    const stream = localStreamRef.current;
    if (!stream) return;
    const videoTracks = stream.getVideoTracks();
    if (videoTracks.length > 0) {
      const nextOff = !isCameraOff;
      videoTracks.forEach((t) => {
        t.enabled = !nextOff;
      });
      setIsCameraOff(nextOff);
    } else if (isCameraOff) {
      try {
        const camStream = await navigator.mediaDevices.getUserMedia({ video: true });
        const camTrack = camStream.getVideoTracks()[0];
        if (camTrack) {
          stream.addTrack(camTrack);
          const sender = pcRef.current?.getSenders().find((s) => s.track?.kind === 'video');
          if (sender) {
            await sender.replaceTrack(camTrack);
          } else if (pcRef.current) {
            pcRef.current.addTrack(camTrack, stream);
          }
          setLocalStream(new MediaStream(stream.getTracks()));
          setIsCameraOff(false);
        }
      } catch (_e) {}
    }
  };

  const toggleScreenShare = async () => {
    if (!pcRef.current) return;
    if (isScreenSharing) {
      screenStreamRef.current?.getTracks().forEach((t) => t.stop());
      screenStreamRef.current = null;
      const camTrack = localStreamRef.current?.getVideoTracks()[0] || null;
      const sender = pcRef.current.getSenders().find((s) => s.track?.kind === 'video');
      if (sender && camTrack) {
        await sender.replaceTrack(camTrack);
      }
      setIsScreenSharing(false);
    } else {
      try {
        const displayStream = await navigator.mediaDevices.getDisplayMedia({ video: true });
        const screenTrack = displayStream.getVideoTracks()[0];
        if (!screenTrack) return;
        screenStreamRef.current = displayStream;

        const sender = pcRef.current.getSenders().find((s) => s.track?.kind === 'video');
        if (sender) {
          await sender.replaceTrack(screenTrack);
        } else {
          pcRef.current.addTrack(screenTrack, localStreamRef.current || displayStream);
        }

        screenTrack.onended = () => {
          const camTrack = localStreamRef.current?.getVideoTracks()[0] || null;
          if (sender && camTrack) sender.replaceTrack(camTrack);
          setIsScreenSharing(false);
        };
        setIsScreenSharing(true);
      } catch (_e) {}
    }
  };

  return (
    <div className="h-screen w-screen bg-[#080B14] text-[#F8FAFC] flex flex-col overflow-hidden font-sans relative">
      {/* Top Floating Incoming Message Notification */}
      {incomingNotification && (
        <div
          onClick={() => {
            const foundRoom = rooms.find(
              (r) => (r._id || r.id) === incomingNotification.chatId
            );
            if (foundRoom) {
              setActiveRoom(foundRoom);
            }
            setIncomingNotification(null);
          }}
          className="absolute top-16 right-5 z-40 bg-[#131826] border-2 border-cyan-400 shadow-2xl rounded-2xl p-3.5 max-w-sm flex items-center gap-3 cursor-pointer transition hover:scale-105 duration-200"
        >
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-cyan-400 via-blue-500 to-fuchsia-500 flex items-center justify-center font-bold text-white text-sm shrink-0 shadow-lg">
            🔔
          </div>
          <div className="min-w-0 flex-1">
            <div className="font-extrabold text-xs text-white truncate flex items-center gap-1.5">
              <span>{incomingNotification.senderName}</span>
              <span className="text-[10px] text-cyan-400 font-normal">@{incomingNotification.senderUsername}</span>
            </div>
            <div className="text-[11px] text-[#94A3B8] truncate mt-0.5">
              {incomingNotification.content}
            </div>
          </div>
          <span className="px-2.5 py-1 rounded-lg bg-cyan-500/20 text-cyan-300 text-[10px] font-bold shrink-0">
            Reply
          </span>
        </div>
      )}

      {/* Top Main Navigation */}
      <div className="h-14 bg-gradient-to-r from-[#101524] via-[#151C30] to-[#101524] border-b border-indigo-500/20 px-4 flex items-center justify-between text-xs shadow-sm">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-cyan-400 via-blue-500 to-fuchsia-500 flex items-center justify-center text-white shadow-md shadow-cyan-500/20">
            <Send className="w-4 h-4 -rotate-12" />
          </div>
          <span className="font-black tracking-wider bg-gradient-to-r from-cyan-300 via-sky-400 to-fuchsia-400 bg-clip-text text-transparent text-base">
            CHATTER
          </span>
        </div>

        <StatusBadge />
      </div>

      {/* Call Status Toast */}
      {callNotice && (
        <div className="bg-amber-500/20 border-b border-amber-400/30 text-amber-200 px-4 py-1.5 text-xs text-center font-medium">
          {callNotice}
        </div>
      )}

      {/* Main Chat Workspace */}
      <div className="flex-1 flex overflow-hidden">
        <ChatSidebar
          rooms={rooms}
          activeRoomId={activeRoom?._id || activeRoom?.id}
          onSelectRoom={(r) => setActiveRoom(r)}
          onOpenCreateModal={() => setCreateModalOpen(true)}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          filter={filter}
          onFilterChange={setFilter}
          onDirectChatStarted={handleRoomCreated}
        />

        {/* Active Conversation Area */}
        <div className="flex-1 flex flex-col bg-gradient-to-b from-[#080B14] via-[#0B101D] to-[#080B14] relative">
          <ChatHeader
            room={activeRoom}
            currentUsername={user?.username}
            typingUser={typingUser}
            selfDestructSec={selfDestructSec}
            onToggleTimer={() => setSelfDestructSec((s) => (s === 0 ? 10 : s === 10 ? 60 : 0))}
            onStartAudioCall={() => startCall('audio')}
            onStartVideoCall={() => startCall('video')}
            inCall={Boolean(callState || incomingCall)}
          />

          <MessageList
            messages={messages}
            currentUserId={user?._id || user?.id}
            onMediaClick={(m) => setLightboxMedia(m)}
          />

          <MessageInput
            onSendMessage={handleSendMessage}
            onUploadMedia={handleUploadMedia}
            isUploading={false}
          />
        </div>
      </div>

      {/* Modals & Call Overlay */}
      <CreateRoomModal
        isOpen={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
        onRoomCreated={handleRoomCreated}
      />

      <MediaLightbox media={lightboxMedia} onClose={() => setLightboxMedia(null)} />

      <CallModal
        incomingCall={incomingCall}
        callState={callState}
        localStream={localStream}
        remoteStream={remoteStream}
        isMuted={isMuted}
        isCameraOff={isCameraOff}
        isScreenSharing={isScreenSharing}
        onAccept={acceptIncomingCall}
        onReject={rejectIncomingCall}
        onEndCall={endActiveCall}
        onToggleMute={toggleMute}
        onToggleCamera={toggleCamera}
        onToggleScreenShare={toggleScreenShare}
      />
    </div>
  );
}
