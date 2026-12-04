import * as THREE from 'three';

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

class Spring1D {
  constructor(stiffness, damping, initial = 0) {
    this.k = stiffness;
    this.d = damping;
    this.x = initial;
    this.v = 0;
  }

  step(target, impulse, dt) {
    const force = (target - this.x) * this.k - this.v * this.d + impulse;
    this.v += force * dt;
    this.x += this.v * dt;
    return this.x;
  }
}

export class RideMotionController {
  constructor(rockingCar, emperorRig) {
    this.car = rockingCar;
    this.rig = emperorRig;

    this.state = 'running'; // 'running' | 'stopping' | 'idle' | 'starting'
    this.phase = 0.35;
    this.speedScale = 1.0;
    this.amplitude = 1.0;
    this.startupTimer = 0;
    this.elapsed = 0;

    // Previous kinematic values for acceleration calculation
    this.prevPitch = 0;
    this.prevPitchVel = 0;
    this.prevRoll = 0;
    this.prevRollVel = 0;
    this.prevHeave = 0;
    this.prevHeaveVel = 0;

    // Emperor coupled multi-body spring oscillators (前仰后合)
    this.spineLowerPitch = new Spring1D(44, 6.2, -0.04);
    this.spineUpperPitch = new Spring1D(38, 5.4, -0.02);
    this.spineRoll = new Spring1D(48, 7.0, 0);
    this.neckPitch = new Spring1D(56, 7.5, 0.05);
    this.headPitch = new Spring1D(52, 6.8, 0.04);
    this.headYaw = new Spring1D(28, 5.8, 0);

    // Secondary prop springs
    this.bellPitch = new Spring1D(64, 4.2, 0);
    this.bellRoll = new Spring1D(58, 4.4, 0);
    this.beardPitch = new Spring1D(45, 5.2, 0);
    this.yupeiL = new Spring1D(52, 4.0, 0);
    this.yupeiR = new Spring1D(52, 4.0, 0);
    this.swordPitch = new Spring1D(38, 5.6, 0.32);
    this.sleeveL = new Spring1D(36, 4.6, 0);
    this.sleeveR = new Spring1D(36, 4.6, 0);
    this.chongerL = new Spring1D(62, 4.5, 0);
    this.chongerR = new Spring1D(62, 4.5, 0);

    // 24 Crown bead tassel pendulums
    this.tasselSprings = this.rig.tassels.map((t, i) => ({
      pitch: new Spring1D(62 + (i % 5) * 3, 3.6 + (i % 3) * 0.35, 0),
      roll: new Spring1D(54 + (i % 4) * 3, 3.8 + (i % 3) * 0.3, 0),
      meta: t,
    }));

    // Natural eye blink timer
    this.blinkCooldown = 2.4;
    this.blinkPhase = -1;

    // Reusable temp objects for 2-bone arm IK
    this._targetWorld = new THREE.Vector3();
    this._targetLocal = new THREE.Vector3();
    this._dir = new THREE.Vector3();
    this._pole = new THREE.Vector3();
    this._bendAxis = new THREE.Vector3();
    this._elbowDir = new THREE.Vector3();
    this._xAxis = new THREE.Vector3();
    this._yAxis = new THREE.Vector3();
    this._rotMat = new THREE.Matrix4();
    this._wristLocal = new THREE.Vector3();
    this._elbowPos = new THREE.Vector3();
    this._foreDir = new THREE.Vector3();
    this._upRef = new THREE.Vector3(0, 1, 0);
  }

  triggerCoinStart() {
    this.state = 'starting';
    this.startupTimer = 0;
    if (this.amplitude < 0.25) {
      this.amplitude = 0.25;
    }
  }

  forceIdle() {
    this.state = 'idle';
    this.amplitude = 0;
    this.phase = 0;
  }

  toggleRun() {
    if (this.state === 'running' || this.state === 'starting') {
      this.state = 'stopping';
    } else {
      this.triggerCoinStart();
    }
    return this.state;
  }

  isActive() {
    return this.state === 'running' || this.state === 'starting';
  }

  setSpeedScale(v) {
    this.speedScale = clamp(v, 0.4, 2.0);
  }

  _solveArmIK(armParts, anchorObj, sx) {
    const { shoulder, upperArm, forearm, hand } = armParts;
    const L1 = this.rig.UPPER_ARM_LEN;
    const L2 = this.rig.FOREARM_LEN;

    // Ensure spine matrices are current before querying local targets
    anchorObj.getWorldPosition(this._targetWorld);
    this._targetLocal.copy(this._targetWorld);
    shoulder.parent.worldToLocal(this._targetLocal);
    this._targetLocal.sub(shoulder.position);

    const rawDist = this._targetLocal.length();
    const d = clamp(rawDist, Math.abs(L1 - L2) + 0.015, L1 + L2 - 0.012);
    this._dir.copy(this._targetLocal).normalize();

    // Law of cosines for shoulder angle
    const cosA = clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1);
    const angle1 = Math.acos(cosA);

    // Pole vector: elbows flare outward and slightly down/back
    this._pole.set(sx * 0.88, -0.52, -0.25).normalize();
    const dotPole = this._pole.dot(this._dir);
    this._bendAxis.copy(this._pole).addScaledVector(this._dir, -dotPole);
    if (this._bendAxis.lengthSq() < 1e-5) {
      this._bendAxis.set(sx, -0.5, 0).normalize();
    } else {
      this._bendAxis.normalize();
    }

    // Elbow direction from shoulder
    this._elbowDir
      .copy(this._dir)
      .multiplyScalar(Math.cos(angle1))
      .addScaledVector(this._bendAxis, Math.sin(angle1))
      .normalize();

    // Orient upperArm (+Z points along _elbowDir)
    this._xAxis.crossVectors(this._upRef, this._elbowDir);
    if (this._xAxis.lengthSq() < 1e-5) {
      this._xAxis.set(1, 0, 0);
    } else {
      this._xAxis.normalize();
    }
    this._yAxis.crossVectors(this._elbowDir, this._xAxis).normalize();
    this._rotMat.makeBasis(this._xAxis, this._yAxis, this._elbowDir);
    upperArm.quaternion.setFromRotationMatrix(this._rotMat);

    // Forearm vector from elbow to target in upperArm local space
    this._elbowPos.copy(this._elbowDir).multiplyScalar(L1);
    this._wristLocal.copy(this._targetLocal).sub(this._elbowPos);
    const invQ = upperArm.quaternion.clone().invert();
    this._foreDir.copy(this._wristLocal).applyQuaternion(invQ).normalize();

    // Orient forearm (+Z points along _foreDir)
    this._xAxis.crossVectors(this._upRef, this._foreDir);
    if (this._xAxis.lengthSq() < 1e-5) {
      this._xAxis.set(1, 0, 0);
    } else {
      this._xAxis.normalize();
    }
    this._yAxis.crossVectors(this._foreDir, this._xAxis).normalize();
    this._rotMat.makeBasis(this._xAxis, this._yAxis, this._foreDir);
    forearm.quaternion.setFromRotationMatrix(this._rotMat);

    // Slightly roll hand inward over handlebar grip
    hand.rotation.set(0.25, 0, sx * -0.28);
  }

  update(rawDt, beatPhase = 0, energy = 0.6, neonScale = 1.0) {
    const dt = Math.min(rawDt, 0.04);
    this.elapsed += dt;

    // 1. State envelope
    let lurchBurst = 0;
    if (this.state === 'starting') {
      this.startupTimer += dt;
      this.amplitude = Math.min(1.0, this.amplitude + dt * 2.4);
      // Initial mechanical solenoid kick lurch
      lurchBurst = Math.exp(-this.startupTimer * 4.5) * Math.sin(this.startupTimer * 22) * 0.08;
      if (this.startupTimer > 0.7) {
        this.state = 'running';
      }
    } else if (this.state === 'running') {
      this.amplitude = Math.min(1.0, this.amplitude + dt * 1.5);
    } else if (this.state === 'stopping') {
      this.amplitude = Math.max(0, this.amplitude - dt * 0.55);
      if (this.amplitude <= 0.004) {
        this.amplitude = 0;
        this.state = 'idle';
      }
    }

    // 2. Nonlinear crank-spring oscillator
    const baseOmega = Math.PI * 2 * 1.05 * this.speedScale; // ~1.05 full rocking cycles/sec
    this.phase += baseOmega * dt * (0.35 + 0.65 * this.amplitude);

    const phi = this.phase;
    // Asymmetric cam-crank phase warp: slower noble rear tilt, lively forward lunge & spring rebound
    const psi = phi + 0.30 * Math.sin(phi) - 0.09 * Math.sin(2 * phi);
    const amp = this.amplitude;

    const camShudder = Math.sin(11 * phi) * Math.pow(Math.max(0, -Math.sin(psi)), 3) * 0.007 * amp;
    const pitch =
      (0.205 * Math.sin(psi) + 0.038 * Math.sin(2 * psi - 0.45)) * amp + lurchBurst + camShudder;
    const heave = (0.048 * Math.cos(psi) + 0.018 * Math.sin(psi) * Math.sin(psi)) * amp;
    const roll = (0.042 * Math.sin(0.5 * phi + 0.7) + 0.014 * Math.sin(3 * phi)) * amp;
    const yaw = (0.022 * Math.sin(0.5 * phi - 0.3)) * amp;

    // Apply transform to rocking car body
    this.car.rockerPivot.rotation.set(pitch, yaw, roll);
    this.car.rockerPivot.position.y = 0.44 + heave;

    // Animate exposed undercarriage coil spring + crank arm
    this.car.springMesh.scale.set(1 + heave * 0.8, 1 + heave * 3.8, 1 + heave * 0.8);
    this.car.springMesh.rotation.set(pitch * 0.45, 0, roll * 0.45);
    this.car.crankArm.rotation.x = pitch * 1.3;
    this.car.crankArm.position.y = 0.39 + heave * 0.55;

    // Finite-difference velocities & accelerations for Emperor multi-body coupling
    const safeDt = Math.max(dt, 0.005);
    const pitchVel = (pitch - this.prevPitch) / safeDt;
    const pitchAcc = clamp((pitchVel - this.prevPitchVel) / safeDt, -25, 25);
    const rollVel = (roll - this.prevRoll) / safeDt;
    const rollAcc = clamp((rollVel - this.prevRollVel) / safeDt, -20, 20);
    const heaveVel = (heave - this.prevHeave) / safeDt;
    const heaveAcc = clamp((heaveVel - this.prevHeaveVel) / safeDt, -15, 15);

    this.prevPitch = pitch;
    this.prevPitchVel = pitchVel;
    this.prevRoll = roll;
    this.prevRollVel = rollVel;
    this.prevHeave = heave;
    this.prevHeaveVel = heaveAcc;

    // 3. Coupled Emperor Multi-Body Dynamics (前仰后合)
    // Inertial lag + gravity lean + slight rhythmic imperial bracing
    const leanBase = -0.05; // slightly leaned forward gripping handlebars
    const lowerTarget = leanBase + pitch * 0.42;
    const lowerRot = this.spineLowerPitch.step(lowerTarget, -pitchAcc * 0.52 + heaveAcc * 0.14, dt);

    const upperTarget = 0.02 + pitch * 0.36;
    const upperRot = this.spineUpperPitch.step(upperTarget, -pitchAcc * 0.64, dt);

    const rollRot = this.spineRoll.step(roll * 0.32, -rollAcc * 0.42, dt);

    this.rig.spineLower.rotation.set(clamp(lowerRot, -0.45, 0.45), 0, clamp(rollRot * 0.5, -0.2, 0.2));
    this.rig.spineUpper.rotation.set(clamp(upperRot, -0.42, 0.42), 0, clamp(rollRot * 0.5, -0.2, 0.2));

    // Neck & head compensate partially to keep imperial gaze dignified while still bobbing dynamically
    const totalTorsoPitch = pitch + lowerRot + upperRot;
    const neckRot = this.neckPitch.step(-totalTorsoPitch * 0.38 + 0.04, -pitchAcc * 0.22, dt);
    const headRot = this.headPitch.step(-totalTorsoPitch * 0.26, -pitchAcc * 0.32, dt);
    const headYawRot = this.headYaw.step(Math.sin(this.elapsed * 0.55) * 0.06, -rollAcc * 0.08, dt);

    this.rig.neck.rotation.x = clamp(neckRot, -0.28, 0.30);
    this.rig.head.rotation.set(clamp(headRot, -0.26, 0.28), headYawRot, clamp(-rollRot * 0.35, -0.15, 0.15));

    // Natural eye blink
    this.blinkCooldown -= dt;
    if (this.blinkCooldown <= 0 && this.blinkPhase < 0) {
      this.blinkPhase = 0;
      this.blinkCooldown = 2.6 + ((Math.sin(this.elapsed * 3.7) * 0.5 + 0.5) * 2.8);
    }
    let lidClose = 0;
    if (this.blinkPhase >= 0) {
      this.blinkPhase += dt / 0.14;
      if (this.blinkPhase >= 1) {
        this.blinkPhase = -1;
      } else {
        lidClose = Math.sin(this.blinkPhase * Math.PI);
      }
    }
    for (const lid of this.rig.eyelids) {
      lid.rotation.x = -0.35 + lidClose * 0.85;
    }

    // 4. Secondary physics: Crown 十二旒 tassels, chonger, beard, jade pendants, sword, sleeves, goat bell
    for (const ts of this.tasselSprings) {
      const m = ts.meta;
      // Target hangs vertically relative to head pitch, plus inertial swing from pitchAcc & lateral wobble
      const pTarget = -headRot - neckRot - totalTorsoPitch * 0.45;
      const pImp = -pitchAcc * 0.58 + Math.sin(this.elapsed * 2.1 + m.phaseBias * 3) * 0.18 * amp;
      const rImp = -rollAcc * 0.55 + Math.cos(this.elapsed * 1.8 + m.phaseBias * 2) * 0.15 * amp;

      let pVal = ts.pitch.step(pTarget, pImp, dt);
      const rVal = ts.roll.step(-roll * 0.4, rImp, dt);

      // Front tassels must never swing backward through the Emperor's forehead/nose
      if (m.isFront) {
        pVal = clamp(pVal, -0.02, 0.58);
      } else {
        pVal = clamp(pVal, -0.58, 0.12);
      }
      m.group.rotation.set(pVal, 0, clamp(rVal, -0.42, 0.42));
    }

    const chL = this.chongerL.step(-totalTorsoPitch * 0.4, -pitchAcc * 0.35, dt);
    const chR = this.chongerR.step(-totalTorsoPitch * 0.4, -pitchAcc * 0.35, dt);
    this.rig.chongerL.rotation.set(clamp(chL, -0.35, 0.35), 0, clamp(-rollAcc * 0.04, -0.25, 0.25));
    this.rig.chongerR.rotation.set(clamp(chR, -0.35, 0.35), 0, clamp(-rollAcc * 0.04, -0.25, 0.25));

    const bPitch = this.beardPitch.step(clamp(-totalTorsoPitch * 0.28, -0.02, 0.32), -pitchAcc * 0.22, dt);
    this.rig.beardGroup.rotation.x = clamp(bPitch, -0.02, 0.34);

    this.rig.yupeiL.rotation.set(
      clamp(this.yupeiL.step(-pitch * 0.4, -pitchAcc * 0.38, dt), -0.45, 0.45),
      0,
      clamp(roll * 0.35 + 0.08, -0.25, 0.35)
    );
    this.rig.yupeiR.rotation.set(
      clamp(this.yupeiR.step(-pitch * 0.4, -pitchAcc * 0.38, dt), -0.45, 0.45),
      0,
      clamp(roll * 0.35 - 0.08, -0.35, 0.25)
    );

    this.rig.swordGroup.rotation.x = clamp(
      this.swordPitch.step(0.32 - pitch * 0.22, -pitchAcc * 0.18, dt),
      0.08,
      0.56
    );

    this.rig.armL.sleeveDrop.rotation.x = clamp(
      this.sleeveL.step(-pitch * 0.35, -pitchAcc * 0.34, dt),
      -0.42,
      0.42
    );
    this.rig.armR.sleeveDrop.rotation.x = clamp(
      this.sleeveR.step(-pitch * 0.35, -pitchAcc * 0.34, dt),
      -0.42,
      0.42
    );

    this.car.bellPivot.rotation.set(
      clamp(this.bellPitch.step(-pitch * 0.55, -pitchAcc * 0.48, dt), -0.55, 0.55),
      0,
      clamp(this.bellRoll.step(-roll * 0.65, -rollAcc * 0.48, dt), -0.5, 0.5)
    );

    // 5. Update world matrices, then lock both arms cleanly onto kiddy-ride handlebars via 2-bone IK
    this.car.rockerPivot.updateMatrixWorld(true);
    this._solveArmIK(this.rig.armL, this.car.handleAnchorL, 1);
    this._solveArmIK(this.rig.armR, this.car.handleAnchorR, -1);

    // 6. Update kiddy-ride colorful LED chase lights synced with beat
    this.car.updateLights(this.elapsed, beatPhase, energy, this.amplitude > 0.08, neonScale);
  }
}
