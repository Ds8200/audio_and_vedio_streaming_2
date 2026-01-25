'use client';
import { WS_URL } from "@/app/constanst/api";
import { useEffect, useRef, useState } from "react";

type SignalData =
    | { type: "offer"; offer: RTCSessionDescriptionInit }
    | { type: "answer"; answer: RTCSessionDescriptionInit }
    | { type: "ice"; candidate: RTCIceCandidateInit };

export const useRoomPage = (roomId: string) => {
    const localVideo = useRef<HTMLVideoElement>(null);
    const remoteVideo = useRef<HTMLVideoElement>(null);

    const pc = useRef<RTCPeerConnection | null>(null);
    const ws = useRef<WebSocket | null>(null);

    const [isLoading, setIsLoading] = useState<Boolean>(true);
    const [isWsConnected, setIsWsConnected] = useState<Boolean>(false);

    useEffect(() => {
        if (!WS_URL) return; // Wait for WS URL to be fetched

        ws.current = new WebSocket(`${WS_URL}/${roomId}`);

        pc.current = new RTCPeerConnection({
            iceServers: [{ urls: "stun:stun.l.google.com:19302" }]
        });

        pc.current.onicecandidate = (event) => {
            if (event.candidate && ws.current?.readyState === WebSocket.OPEN) {
                ws.current.send(JSON.stringify({ type: "ice", candidate: event.candidate }));
            }
        };

        pc.current.ontrack = (event) => {
            if (remoteVideo.current) {
                remoteVideo.current.srcObject = event.streams[0];
            }
        };

        ws.current.onopen = () => {
            setIsLoading(false);
            setIsWsConnected(true);
            console.log("WebSocket connected");

            const startMedia = async () => {
                try {
                    const stream = await navigator.mediaDevices.getUserMedia({
                        video: true,
                        audio: true
                    });

                    if (localVideo.current) {
                        localVideo.current.srcObject = stream;
                    }

                    stream.getTracks().forEach((track) => pc.current?.addTrack(track, stream));

                    // יוצרים offer רק אחרי שה-WEB_SOCKET פתוח
                    if (pc.current) {
                        const offer = await pc.current.createOffer();
                        await pc.current.setLocalDescription(offer);
                        ws.current?.send(JSON.stringify({ type: "offer", offer }));
                    }
                } catch (err) {
                    console.error("Failed to start media:", err);
                }
            };

            startMedia();
        };

        ws.current.onmessage = async (event) => {
            if (!pc.current) return;

            try {
                const data: SignalData = JSON.parse(event.data);

                switch (data.type) {
                    case "offer":
                        await pc.current.setRemoteDescription(data.offer);
                        const answer = await pc.current.createAnswer();
                        await pc.current.setLocalDescription(answer);
                        if (ws.current?.readyState === WebSocket.OPEN) {
                            ws.current.send(JSON.stringify({ type: "answer", answer }));
                        }
                        break;

                    case "answer":
                        await pc.current.setRemoteDescription(data.answer);
                        break;

                    case "ice":
                        if (data.candidate) {
                            await pc.current.addIceCandidate(data.candidate);
                        }
                        break;
                }
            } catch (err) {
                console.error("Error handling WebSocket message:", err);
            }
        };

        ws.current.onclose = () => {
            setIsWsConnected(false);
            localVideo.current = null;
            remoteVideo.current = null;
            pc.current = null;
            ws.current = null;
        };

        // Cleanup
        return () => {
            ws.current?.close();
            pc.current?.close();
        };
    }, []);

    return {
        localVideo,
        remoteVideo,
        isLoading,
        isWsConnected
    };
};