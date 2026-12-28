import * as THREE from 'three';
import { CameraMode } from '../types';

export class CameraController {
  mode: CameraMode = 'third';
  yaw = Math.PI; // facing slightly toward village center/skyline
  pitch = 0.24;
  orbitDistance = 9.5;
  thirdDistance = 6.8;

  private readonly _desiredPos = new THREE.Vector3();
  private readonly _lookAt = new THREE.Vector3();
  private readonly _currLookAt = new THREE.Vector3();
  private initialized = false;

  setMode(mode: CameraMode): void {
    this.mode = mode;
    if (mode === 'first') this.pitch = 0.05;
    if (mode === 'third') this.pitch = Math.max(0.08, Math.min(0.85, this.pitch));
    if (mode === 'orbit') this.pitch = Math.max(0.22, Math.min(1.15, this.pitch));
  }

  rotate(deltaX: number, deltaY: number): void {
    const sensitivity = 0.0052;
    this.yaw -= deltaX * sensitivity;
    const minPitch = this.mode === 'first' ? -0.9 : 0.08;
    const maxPitch = this.mode === 'first' ? 1.05 : 1.2;
    this.pitch = THREE.MathUtils.clamp(this.pitch + deltaY * sensitivity, minPitch, maxPitch);
  }

  zoom(delta: number): void {
    if (this.mode === 'orbit') {
      this.orbitDistance = THREE.MathUtils.clamp(this.orbitDistance + delta * 0.015, 4.5, 36);
    } else if (this.mode === 'third') {
      this.thirdDistance = THREE.MathUtils.clamp(this.thirdDistance + delta * 0.01, 3.8, 16);
    }
  }

  update(
    camera: THREE.PerspectiveCamera,
    targetPos: THREE.Vector3,
    targetYaw: number,
    dt: number,
    mountedExtraDist = 0,
    mountedExtraHeight = 0,
    isFlying = false
  ): void {
    const headHeight = 1.62 + mountedExtraHeight;

    if (this.mode === 'first') {
      this._desiredPos.set(targetPos.x, targetPos.y + headHeight, targetPos.z);
      const lookDist = 12;
      this._lookAt.set(
        this._desiredPos.x - Math.sin(this.yaw) * Math.cos(this.pitch) * lookDist,
        this._desiredPos.y - Math.sin(this.pitch) * lookDist,
        this._desiredPos.z - Math.cos(this.yaw) * Math.cos(this.pitch) * lookDist
      );
      camera.position.copy(this._desiredPos);
      camera.lookAt(this._lookAt);
      this._currLookAt.copy(this._lookAt);
      this.initialized = true;
      return;
    }

    const baseDist = (this.mode === 'orbit' ? this.orbitDistance : this.thirdDistance) + mountedExtraDist;
    const followYaw = this.mode === 'third' && isFlying ? targetYaw + Math.PI : this.yaw;

    const horiz = Math.cos(this.pitch) * baseDist;
    const vert = Math.sin(this.pitch) * baseDist + 1.35 + mountedExtraHeight * 0.65;

    this._desiredPos.set(
      targetPos.x + Math.sin(followYaw) * horiz,
      Math.max(targetPos.y + 0.8, targetPos.y + vert),
      targetPos.z + Math.cos(followYaw) * horiz
    );
    this._lookAt.set(targetPos.x, targetPos.y + 1.25 + mountedExtraHeight * 0.55, targetPos.z);

    if (!this.initialized) {
      camera.position.copy(this._desiredPos);
      this._currLookAt.copy(this._lookAt);
      this.initialized = true;
    } else {
      const lambda = isFlying ? 6 : 10;
      camera.position.x = THREE.MathUtils.damp(camera.position.x, this._desiredPos.x, lambda, dt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, this._desiredPos.y, lambda, dt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, this._desiredPos.z, lambda, dt);
      this._currLookAt.x = THREE.MathUtils.damp(this._currLookAt.x, this._lookAt.x, lambda + 2, dt);
      this._currLookAt.y = THREE.MathUtils.damp(this._currLookAt.y, this._lookAt.y, lambda + 2, dt);
      this._currLookAt.z = THREE.MathUtils.damp(this._currLookAt.z, this._lookAt.z, lambda + 2, dt);
    }

    camera.lookAt(this._currLookAt);
  }
}
