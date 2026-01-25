'use client';

import { VideoWrapper } from "../VideoWrapper/VideoWrapper";
import { useRoomPage } from "./useRoomPage";
import styles from "./RoomPage.module.scss";

export const RoomPage = () => {
    const {
        localVideo,
        remoteVideo,
        isLoading,
        isWsConnected
    } = useRoomPage("room1");

    if (isLoading) {
        return (
            <div className={styles.box}>
                <div className={styles.loading}>
                    <p className={styles.loadingText}>
                        מתחבר לשיחה...
                    </p>
                </div>
            </div>
        );
    }

    if (!isWsConnected) {
        return (
            <div className={styles.box}>
                <div className={styles.disconnected}>
                    <p className={styles.disconnectedText}>
                        יש כבר שני אנשים מחוברים
                    </p>
                </div>
            </div>
        );
    }

    return (
        <div className={styles.box}>
            <VideoWrapper
                videoRef={localVideo}
                username="אני"
                isLocal
            />

            <VideoWrapper
                videoRef={remoteVideo}
                username="מרוחק"
            />
        </div>
    );
};
