'use client';

import { useEffect, useRef, useState } from "react";

type SignalData =
    | { type: "offer"; offer: RTCSessionDescriptionInit; from: string }
    | { type: "answer"; answer: RTCSessionDescriptionInit; from: string }
    | { type: "ice"; candidate: RTCIceCandidateInit; from: string }
    | { type: "init"; user_id: string; existing_users: string[] };

interface RemoteUser {
    userId: string;
    stream: MediaStream;
}

export const AppMain2 = () => {
    const localVideo = useRef<HTMLVideoElement>(null);
    const ws = useRef<WebSocket>(null);
    const pcMap = useRef<Map<string, RTCPeerConnection>>(new Map());
    const [remoteUsers, setRemoteUsers] = useState<RemoteUser[]>([]);
    const localStream = useRef<MediaStream>(null);
    const userId = useRef<string>(null);

    // Map לשמירת מצב negotiation כדי למנוע קריאה כפולה של setRemoteDescription
    const pendingAnswer = useRef<Map<string, RTCSessionDescriptionInit>>(new Map());

    useEffect(() => {
        const roomId = "room1";
        ws.current = new WebSocket(`ws://localhost:8000/ws/${roomId}`);

        ws.current.onmessage = async (event) => {
            const data: SignalData = JSON.parse(event.data);

            switch (data.type) {
                case "init":
                    userId.current = data.user_id;
                    // צור offer לכל המשתמשים הקיימים
                    data.existing_users.forEach((peerId) => createPeerConnection(peerId, true));
                    break;

                case "offer":
                    await handleOffer(data.offer, data.from);
                    break;

                case "answer":
                    await handleAnswer(data.answer, data.from);
                    break;

                case "ice":
                    await handleIce(data.candidate, data.from);
                    break;
            }
        };

        // התחלת המדיה המקומית
        const startMedia = async () => {
            const stream = await navigator.mediaDevices.getUserMedia({
                video: true,
                audio: true,
            });
            localStream.current = stream;
            if (localVideo.current) localVideo.current.srcObject = stream;
        };

        startMedia();
    }, []);

    // יצירת PeerConnection
    const createPeerConnection = async (peerId: string, isInitiator = false) => {
        if (pcMap.current.has(peerId)) return pcMap.current.get(peerId)!;

        const pc = new RTCPeerConnection({
            iceServers: [{ urls: "stun:stun.l.google.com:19302" }]
        });

        // שליחת ICE candidate
        pc.onicecandidate = (event) => {
            if (event.candidate) {
                ws.current?.send(JSON.stringify({
                    type: "ice",
                    candidate: event.candidate,
                }));
            }
        };

        // קבלת track מהצד השני
        pc.ontrack = (event) => {
            setRemoteUsers((prev) => {
                const exists = prev.find(u => u.userId === peerId);
                if (exists) {
                    exists.stream = event.streams[0];
                    return [...prev];
                }
                return [...prev, { userId: peerId, stream: event.streams[0] }];
            });
        };

        // הוספת tracks מקומיים
        localStream.current?.getTracks().forEach(track => pc.addTrack(track, localStream.current!));

        pcMap.current.set(peerId, pc);

        if (isInitiator) {
            // initiator יוצר offer
            const offer = await pc.createOffer();
            await pc.setLocalDescription(offer);
            ws.current?.send(JSON.stringify({ type: "offer", offer, from: userId.current }));
        }

        return pc;
    };

    // טיפול ב-offer
    const handleOffer = async (offer: RTCSessionDescriptionInit, from: string) => {
        const pc = await createPeerConnection(from);
        // אם כבר יש pending answer – אל תשלח שוב
        if (pc.signalingState === "stable") {
            await pc.setRemoteDescription(offer);
            const answer = await pc.createAnswer();
            await pc.setLocalDescription(answer);
            ws.current?.send(JSON.stringify({ type: "answer", answer, from }));
        } else {
            // שמור ל-set מאוחר יותר
            pendingAnswer.current.set(from, offer);
        }
    };

    // טיפול ב-answer
    const handleAnswer = async (answer: RTCSessionDescriptionInit, from: string) => {
        const pc = pcMap.current.get(from);
        if (!pc) return;

        if (pc.signalingState === "have-local-offer") {
            await pc.setRemoteDescription(answer);
        } else {
            // שמור ל-set מאוחר יותר
            pendingAnswer.current.set(from, answer);
        }
    };

    // טיפול ב-ICE
    const handleIce = async (candidate: RTCIceCandidateInit, from: string) => {
        const pc = await createPeerConnection(from);
        await pc.addIceCandidate(candidate);
    };

    return (
        <div style={{ padding: 20 }}>
            <h2>Multi-user WebRTC Room (Fixed)</h2>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
                <div>
                    <h4>Local</h4>
                    <video ref={localVideo} autoPlay muted width={200} />
                </div>

                {remoteUsers.map((user) => (
                    <div key={user.userId}>
                        <h4>{user.userId}</h4>
                        <video
                            autoPlay
                            playsInline
                            ref={(el) => { if (el) el.srcObject = user.stream }}
                            width={200}
                        />
                    </div>
                ))}
            </div>
        </div>
    );
}
