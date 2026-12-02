import React, { useEffect, useRef, useState } from 'react';
import {
  Phone,
  PhoneOff,
  Video,
  VideoOff,
  Mic,
  MicOff,
  Monitor,
  Volume2
} from 'lucide-react';

function formatDuration(seconds) {
  const mins = Math.floor(seconds / 60)
    .toString()
    .padStart(2, '0');
  const secs = (seconds % 60).toString().padStart(2, '0');
  return `${mins}:${secs}`;
}

export default function CallModal({
  incomingCall,
  callState,
  localStream,
  remoteStream,
  isMuted,
  isCameraOff,
  isScreenSharing,
  onAccept,
  onReject,
  onEndCall,
  onToggleMute,
  onToggleCamera,
  onToggleScreenShare
}) {
  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);
  const remoteAudioRef = useRef(null);
  const [elapsedSec, setElapsedSec] = useState(0);

  useEffect(() => {
    if (localVideoRef.current && localStream) {
      localVideoRef.current.srcObject = localStream;
    }
  }, [localStream, callState?.status]);

  useEffect(() => {
    if (remoteVideoRef.current && remoteStream) {
      remoteVideoRef.current.srcObject = remoteStream;
    }
    if (remoteAudioRef.current && remoteStream) {
      remoteAudioRef.current.srcObject = remoteStream;
    }
  }, [remoteStream, callState?.status]);

  useEffect(() => {
    if (callState?.status !== 'connected') {
      setElapsedSec(0);
      return;
    }
    const timer = setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [callState?.status]);

  // 1. Incoming Call Banner / Overlay (for Receiver to attend the call)
  if (incomingCall && !callState) {
    return (
      <div className="fixed inset-0 bg-black/75 backdrop-blur-md flex items-center justify-center p-4 z-50">
        <div className="bg-gradient-to-b from-[#161D31] to-[#101524] border-2 border-cyan-400/50 rounded-3xl p-8 max-w-sm w-full shadow-2xl shadow-cyan-500/20 text-center space-y-6">
          <div className="relative mx-auto w-24 h-24 flex items-center justify-center">
            <span className="absolute inset-0 rounded-full bg-cyan-400/30 animate-ping" />
            <div className="relative w-20 h-20 rounded-full bg-gradient-to-tr from-cyan-400 via-blue-500 to-fuchsia-500 flex items-center justify-center text-2xl font-black text-white shadow-xl">
              {(incomingCall.callerName || incomingCall.callerUsername || 'U').slice(0, 2).toUpperCase()}
            </div>
          </div>

          <div className="space-y-1">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-cyan-500/15 text-cyan-300 text-xs font-bold uppercase tracking-wider">
              {incomingCall.callType === 'video' ? (
                <>
                  <Video className="w-3.5 h-3.5" /> Incoming Video Call
                </>
              ) : (
                <>
                  <Phone className="w-3.5 h-3.5" /> Incoming Voice Call
                </>
              )}
            </span>
            <h2 className="text-xl font-black text-white pt-1">
              {incomingCall.callerName || incomingCall.callerUsername}
            </h2>
            <p className="text-xs text-[#94A3B8]">@{incomingCall.callerUsername} wants to talk over Chatter Network</p>
          </div>

          <div className="flex items-center justify-center gap-6 pt-2">
            <button
              type="button"
              onClick={onReject}
              className="flex flex-col items-center gap-1.5 cursor-pointer group"
            >
              <div className="w-14 h-14 rounded-full bg-rose-500 group-hover:bg-rose-600 text-white flex items-center justify-center shadow-lg shadow-rose-500/30 transition">
                <PhoneOff className="w-6 h-6" />
              </div>
              <span className="text-xs font-semibold text-rose-300">Decline</span>
            </button>

            <button
              type="button"
              onClick={onAccept}
              className="flex flex-col items-center gap-1.5 cursor-pointer group"
            >
              <div className="w-14 h-14 rounded-full bg-gradient-to-r from-emerald-400 to-teal-500 group-hover:scale-105 text-white flex items-center justify-center shadow-lg shadow-emerald-500/35 transition animate-bounce">
                {incomingCall.callType === 'video' ? (
                  <Video className="w-6 h-6" />
                ) : (
                  <Phone className="w-6 h-6" />
                )}
              </div>
              <span className="text-xs font-semibold text-emerald-300">Answer</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 2. Active / Outgoing Call Studio (Google Meet style)
  if (!callState) return null;

  const hasRemoteVideo =
    remoteStream && remoteStream.getVideoTracks().some((t) => t.readyState === 'live' && t.enabled);

  return (
    <div className="fixed inset-0 bg-[#070A12]/95 backdrop-blur-lg z-50 flex flex-col p-4 sm:p-6">
      {/* Hidden/Background audio tag ensures voice always plays even in audio-only calls */}
      <audio ref={remoteAudioRef} autoPlay playsInline className="hidden" />

      {/* Top Call Bar */}
      <div className="flex items-center justify-between px-4 py-3 bg-[#131826]/90 border border-indigo-500/25 rounded-2xl mb-4">
        <div className="flex items-center gap-3">
          <div className="w-3 h-3 rounded-full bg-emerald-400 animate-pulse" />
          <div>
            <div className="text-sm font-bold text-white flex items-center gap-2">
              <span>{callState.peerName || `@${callState.peerUsername}`}</span>
              <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-gradient-to-r from-cyan-500/20 to-fuchsia-500/20 text-cyan-300 border border-cyan-400/30">
                {callState.callType === 'video' ? 'Video Meet' : 'Voice Call'}
              </span>
            </div>
            <div className="text-xs text-[#94A3B8]">
              {callState.status === 'ringing' && 'Calling over network...'}
              {callState.status === 'connecting' && 'Connecting audio & video...'}
              {callState.status === 'connected' && `Connected • ${formatDuration(elapsedSec)}`}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs text-emerald-300 font-semibold">
          <Volume2 className="w-4 h-4" />
          <span className="hidden sm:inline">HD Network Audio</span>
        </div>
      </div>

      {/* Main Stage */}
      <div className="flex-1 relative bg-gradient-to-br from-[#0F1526] via-[#131A2E] to-[#1A1330] border border-indigo-500/25 rounded-3xl overflow-hidden flex items-center justify-center shadow-2xl">
        {/* Remote Video */}
        <video
          ref={remoteVideoRef}
          autoPlay
          playsInline
          className={`w-full h-full object-contain ${hasRemoteVideo ? 'block' : 'hidden'}`}
        />

        {/* Avatar Stage when audio-only or waiting */}
        {!hasRemoteVideo && (
          <div className="flex flex-col items-center justify-center text-center space-y-5 p-6">
            <div className="relative w-32 h-32 flex items-center justify-center">
              <span className="absolute inset-0 rounded-full bg-gradient-to-tr from-cyan-400/30 to-fuchsia-500/30 animate-ping" />
              <div className="relative w-28 h-28 rounded-full bg-gradient-to-tr from-cyan-400 via-blue-500 to-fuchsia-500 flex items-center justify-center text-3xl font-black text-white shadow-2xl">
                {(callState.peerName || callState.peerUsername || 'C').replace(/^@/, '').slice(0, 2).toUpperCase()}
              </div>
            </div>
            <div>
              <h3 className="text-2xl font-black text-white">{callState.peerName || `@${callState.peerUsername}`}</h3>
              <p className="text-sm text-cyan-300 mt-1">
                {callState.status === 'ringing'
                  ? 'Ringing...'
                  : callState.status === 'connecting'
                    ? 'Establishing secure peer connection...'
                    : `Voice Connected • ${formatDuration(elapsedSec)}`}
              </p>
            </div>
          </div>
        )}

        {/* Picture-in-Picture Local Camera */}
        {localStream && (
          <div className="absolute bottom-4 right-4 w-36 sm:w-52 aspect-video bg-[#0B0F1A] border-2 border-cyan-400/60 rounded-2xl overflow-hidden shadow-2xl flex items-center justify-center">
            {localStream.getVideoTracks().length > 0 && !isCameraOff ? (
              <video
                ref={localVideoRef}
                autoPlay
                muted
                playsInline
                className="w-full h-full object-cover scale-x-[-1]"
              />
            ) : (
              <div className="text-xs text-[#94A3B8] font-semibold">Camera Off</div>
            )}
            <span className="absolute bottom-1.5 left-2 px-2 py-0.5 rounded-md bg-black/60 text-[10px] text-white">
              You {isMuted ? '(Muted)' : ''}
            </span>
          </div>
        )}
      </div>

      {/* Google Meet Style Controls Bar */}
      <div className="mt-4 flex items-center justify-center gap-3 sm:gap-4 py-3 px-6 bg-[#131826]/95 border border-indigo-500/25 rounded-2xl self-center shadow-xl">
        <button
          type="button"
          onClick={onToggleMute}
          title={isMuted ? 'Unmute Microphone' : 'Mute Microphone'}
          className={`p-3.5 rounded-2xl cursor-pointer transition flex items-center gap-2 text-xs font-bold ${
            isMuted
              ? 'bg-rose-500 text-white shadow-lg shadow-rose-500/25'
              : 'bg-[#1F2942] text-white hover:bg-[#2A3759]'
          }`}
        >
          {isMuted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
          <span className="hidden sm:inline">{isMuted ? 'Unmute' : 'Mic On'}</span>
        </button>

        <button
          type="button"
          onClick={onToggleCamera}
          title={isCameraOff ? 'Turn Camera On' : 'Turn Camera Off'}
          className={`p-3.5 rounded-2xl cursor-pointer transition flex items-center gap-2 text-xs font-bold ${
            isCameraOff
              ? 'bg-rose-500 text-white shadow-lg shadow-rose-500/25'
              : 'bg-[#1F2942] text-white hover:bg-[#2A3759]'
          }`}
        >
          {isCameraOff ? <VideoOff className="w-5 h-5" /> : <Video className="w-5 h-5" />}
          <span className="hidden sm:inline">{isCameraOff ? 'Cam Off' : 'Cam On'}</span>
        </button>

        <button
          type="button"
          onClick={onToggleScreenShare}
          title={isScreenSharing ? 'Stop Sharing Screen' : 'Share Screen'}
          className={`p-3.5 rounded-2xl cursor-pointer transition flex items-center gap-2 text-xs font-bold ${
            isScreenSharing
              ? 'bg-cyan-500 text-white shadow-lg shadow-cyan-500/25'
              : 'bg-[#1F2942] text-cyan-300 hover:bg-[#2A3759]'
          }`}
        >
          <Monitor className="w-5 h-5" />
          <span className="hidden sm:inline">{isScreenSharing ? 'Sharing' : 'Present'}</span>
        </button>

        <button
          type="button"
          onClick={onEndCall}
          title="End Call"
          className="px-6 py-3.5 rounded-2xl bg-gradient-to-r from-rose-500 to-red-600 text-white font-bold text-xs cursor-pointer shadow-lg shadow-rose-500/30 hover:opacity-95 transition flex items-center gap-2"
        >
          <PhoneOff className="w-5 h-5" />
          <span>End Call</span>
        </button>
      </div>
    </div>
  );
}
