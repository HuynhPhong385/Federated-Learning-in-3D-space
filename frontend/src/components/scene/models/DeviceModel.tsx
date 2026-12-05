import { useMemo } from 'react';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';

interface DeviceModelProps {
    modelPath: string;
    scale?: number;
}

export function DeviceModel({ modelPath, scale = 1 }: DeviceModelProps) {
    const { scene } = useGLTF(modelPath);

    const clonedScene = useMemo(() => {
    const clone = scene.clone(true);
    clone.traverse((child) => {
        if (child instanceof THREE.Mesh) {
        child.castShadow = true;
        child.receiveShadow = true;
        }
    });
    return clone;
    }, [scene]);

    return <primitive object={clonedScene} scale={scale} />;
}