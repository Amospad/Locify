'use client';

import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Float } from '@react-three/drei';
import * as THREE from 'three';

/**
 * FloatingGeometry - Geometría flotante separada para lazy loading
 * Se importa dinámicamente solo cuando Hero3D decide renderizar 3D
 */
export function FloatingGeometry() {
  const meshRef = useRef<THREE.Group>(null);
  const groupRef = useRef<THREE.Group>(null);

  useFrame((state) => {
    if (groupRef.current) {
      groupRef.current.rotation.y = state.clock.elapsedTime * 0.1;
      groupRef.current.rotation.x = Math.sin(state.clock.elapsedTime * 0.2) * 0.1;
    }
    if (meshRef.current) {
      meshRef.current.rotation.z += 0.005;
    }
  });

  return (
    <group ref={groupRef}>
      <group ref={meshRef} position={[0, 0, 0]}>
        <mesh position={[0, 0, 0]}>
          <torusGeometry args={[3, 0.5, 16, 100]} />
          <meshStandardMaterial 
            color="#2F5D9F" 
            metalness={0.8}
            roughness={0.2}
            emissive="#2F5D9F"
            emissiveIntensity={0.2}
          />
        </mesh>
      </group>

      <Float speed={2} floatIntensity={2}>
        <mesh position={[5, 3, 2]}>
          <sphereGeometry args={[0.5, 32, 32]} />
          <meshStandardMaterial 
            color="#00C853" 
            emissive="#00C853"
            emissiveIntensity={0.5}
          />
        </mesh>
      </Float>
    </group>
  );
}