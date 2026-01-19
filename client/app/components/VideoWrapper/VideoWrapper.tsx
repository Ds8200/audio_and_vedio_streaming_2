'use client';

import { RefObject } from 'react';
import styles from './VideoWrapper.module.scss';

interface VideoWrapperProps {
    videoRef: RefObject<HTMLVideoElement | null>
    username: string;
    isLocal?: boolean;
}

export const VideoWrapper = ({ videoRef, username, isLocal = false }: VideoWrapperProps) => {
    return (
        <div className={`${styles.videoWrapper} ${isLocal ? styles.localVideo : ''}`}>
            <video
                ref={videoRef}
                autoPlay
                playsInline
                muted={isLocal}
            />
            <div className={styles.videoLabel}>{username}</div>
        </div>
    );
}
