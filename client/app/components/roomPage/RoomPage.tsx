'use client';

import { VideoWrapper } from "../VideoWrapper/VideoWrapper";
import { useRoomPage } from "./useRoomPage";

import styles from "./RoomPage.module.scss";

export const RoomPage = () => {
    const { localVideo, remoteVideo } = useRoomPage("room1");

    return (
        <div className={styles.box}>
            <VideoWrapper
                videoRef={localVideo}
                username="אני"
                isLocal={true}
            />
            <VideoWrapper
                videoRef={remoteVideo}
                username={"מרוחק"}
            />
        </div>
    );
};
