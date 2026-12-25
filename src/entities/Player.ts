import { AIR_FRICTION, GRAVITY, GROUND_FRICTION, ICE_FRICTION, MAX_FALL_SPEED, TILE_SIZE } from '../engine/Constants';
import { Input } from '../engine/Input';
import { Body, moveBody } from '../engine/Physics';
import { RunState } from '../systems/RunState';
import { Tile, TileMap } from '../world/TileMap';
import { PickupEntity, RopeEntity } from './Objects';

export class Player implements Body {
  public x: number;
  public y: number;
  public vx = 0;
  public vy = 0;
  public hw = 4.5;
  public hh = 6.5;
  public onGround = false;
  public onIce = false;
  public inWater = false;
  public inWeb = false;
  public hitWall = 0;
  public hitCeiling = false;

  public facing = 1;
  public animTimer = 0;
  public coyoteTimer = 0;
  public dropThroughTimer = 0;
  public invulnTimer = 0;
  public stunTimer = 0;

  public climbing = false;
  public ledgeGrabbing = false;
  public ledgeDir = 0;
  public wallClinging = false;
  public ducking = false;

  // Whip
  public whipTimer = 0; // > 0 while whipping (0.24s total)
  public whipHitSet = new Set<number>();

  // Jetpack fuel
  public jetFuel = 1.0;

  // Fall damage tracker
  public fallStartY = 0;
  public wasFalling = false;

  // Carrying
  public carried: PickupEntity | null = null;
  public carriedEnemy: { x: number; y: number; vx: number; vy: number; facing: number; state: string; timer: number; alive: boolean } | null = null;
  public weaponCooldown = 0;

  // Alive
  public alive = true;

  constructor(x: number, y: number) {
    this.x = x;
    this.y = y;
    this.fallStartY = y;
  }

  get state(): 'idle' | 'run' | 'jump' | 'fall' | 'climb' | 'ledge' | 'duck' | 'stun' {
    if (this.stunTimer > 0) return 'stun';
    if (this.ledgeGrabbing || this.wallClinging) return 'ledge';
    if (this.climbing) return 'climb';
    if (this.ducking && this.onGround) return 'duck';
    if (!this.onGround) return this.vy < 0 ? 'jump' : 'fall';
    if (Math.abs(this.vx) > 0.25) return 'run';
    return 'idle';
  }

  get whipPhase(): 'none' | 'back' | 'front' {
    if (this.whipTimer <= 0) return 'none';
    return this.whipTimer > 0.14 ? 'back' : 'front';
  }

  getWhipHitbox(): { x: number; y: number; hw: number; hh: number } | null {
    const p = this.whipPhase;
    if (p === 'none') return null;
    if (p === 'back') {
      return { x: this.x - this.facing * 9, y: this.y - 5, hw: 8, hh: 5.5 };
    }
    // Widened & slightly lowered front whip hitbox so point-blank snakes/spiders/frogs never whiff
    return { x: this.x + this.facing * 12, y: this.y + 0.5, hw: 13, hh: 6 };
  }

  damage(amount: number, knockVx: number, knockVy: number, run: RunState, cause: string): boolean {
    if (this.invulnTimer > 0 || !this.alive) return false;
    run.hp = Math.max(0, run.hp - amount);
    this.invulnTimer = 1.25;
    this.stunTimer = 0.28;
    this.vx = knockVx;
    this.vy = knockVy;
    this.climbing = false;
    this.ledgeGrabbing = false;
    if (run.hp <= 0) {
      this.alive = false;
      run.causeOfDeath = cause;
    }
    return true;
  }

  update(
    input: Input,
    map: TileMap,
    ropes: RopeEntity[],
    run: RunState,
    dt: number,
    callbacks: {
      onJump: () => void;
      onLedgeGrab: () => void;
      onWhip: () => void;
      onBomb: () => void;
      onRope: (dropDown: boolean) => void;
      onThrow: (item: PickupEntity) => void;
      onTryPickup: () => boolean;
      onUseTool: () => void;
      onFallDamage: (dmg: number) => void;
      onSpringBounce: () => void;
      onJetpackFlame: () => void;
    }
  ): void {
    if (!this.alive) return;
    this.animTimer += dt;
    if (this.dropThroughTimer > 0) this.dropThroughTimer = Math.max(0, this.dropThroughTimer - dt);
    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    if (this.whipTimer > 0) this.whipTimer = Math.max(0, this.whipTimer - dt);
    if (this.weaponCooldown > 0) this.weaponCooldown = Math.max(0, this.weaponCooldown - dt);

    if (this.stunTimer > 0) {
      this.stunTimer = Math.max(0, this.stunTimer - dt);
      this.vy = Math.min(MAX_FALL_SPEED, this.vy + GRAVITY);
      moveBody(this, map);
      this.vx *= 0.9;
      return;
    }

    const moveL = input.down('left');
    const moveR = input.down('right');
    const moveU = input.down('up');
    const moveD = input.down('down');
    const sprinting = input.down('run');

    const dirX = (moveR ? 1 : 0) - (moveL ? 1 : 0);
    if (dirX !== 0 && !this.ledgeGrabbing) {
      this.facing = dirX;
    }

    this.ducking = moveD && this.onGround && !this.climbing;

    // Check if overlapping a ladder or unfurled rope (or standing directly on top of a ladder)
    const tx = Math.floor(this.x / TILE_SIZE);
    const ty = Math.floor(this.y / TILE_SIZE);
    const belowFeetTy = Math.floor((this.y + this.hh + 2) / TILE_SIZE);
    const onLadderTile = map.isClimbable(tx, ty) || map.isClimbable(tx, Math.floor((this.y + 4) / TILE_SIZE));
    const standingOnLadderTop = this.onGround && map.isLadderTop(tx, belowFeetTy);
    const onRope = ropes.find(
      (r) => Math.abs(this.x - r.x) < 7 && this.y >= r.topY - 4 && this.y <= r.bottomY + 4
    );
    const canClimb = onLadderTile || Boolean(onRope);

    if (
      ((canClimb && (moveU || (moveD && !this.onGround))) || (standingOnLadderTop && moveD && !input.buffered('jump'))) &&
      !this.climbing &&
      !this.ledgeGrabbing
    ) {
      this.climbing = true;
      this.vx = 0;
      this.vy = 0;
      this.wasFalling = false;
      if (standingOnLadderTop && moveD) {
        this.y += 4;
        this.onGround = false;
      }
      if (onRope) this.x = onRope.x;
      else this.x = tx * TILE_SIZE + TILE_SIZE / 2;
    }

    // Ledge grab handling
    if (this.ledgeGrabbing) {
      this.vx = 0;
      this.vy = 0;
      this.wasFalling = false;
      this.jetFuel = 1.0;

      if (input.buffered('jump')) {
        input.consumeBuffer('jump');
        this.ledgeGrabbing = false;
        this.vy = run.springShoes ? -6.3 : -5.35;
        callbacks.onJump();
      } else if (input.justPressed('down') || (moveD && !moveU)) {
        this.ledgeGrabbing = false;
        this.y += 2;
      } else if (dirX === -this.ledgeDir && dirX !== 0) {
        this.ledgeGrabbing = false;
      }
      return;
    }

    // Climbing handling
    if (this.climbing) {
      this.wasFalling = false;
      this.jetFuel = 1.0;
      const climbSpeed = 1.85;
      this.vx = dirX * 0.8;
      this.vy = ((moveD ? 1 : 0) - (moveU ? 1 : 0)) * climbSpeed;
      moveBody(this, map, moveD);

      const nowTx = Math.floor(this.x / TILE_SIZE);
      const nowTy = Math.floor(this.y / TILE_SIZE);
      const stillOnLadder =
        map.isClimbable(nowTx, nowTy) ||
        map.isClimbable(nowTx, Math.floor((this.y + 4) / TILE_SIZE)) ||
        ropes.some((r) => Math.abs(this.x - r.x) < 7 && this.y >= r.topY - 4 && this.y <= r.bottomY + 4);

      if (input.buffered('jump')) {
        input.consumeBuffer('jump');
        this.climbing = false;
        this.vy = run.springShoes ? -5.8 : -4.9;
        callbacks.onJump();
      } else if (!stillOnLadder) {
        this.climbing = false;
        // Smooth ladder top-out: snap cleanly onto the walkable top of the ladder!
        const ladderBelowTy = Math.floor((this.y + this.hh + 4) / TILE_SIZE);
        if (moveU && map.isLadderTop(nowTx, ladderBelowTy)) {
          this.y = ladderBelowTy * TILE_SIZE - this.hh - 0.1;
          this.vy = 0;
          this.onGround = true;
          this.coyoteTimer = 0.14;
        }
      } else if (this.onGround && moveD && !map.isClimbable(nowTx, Math.floor((this.y + this.hh + 2) / TILE_SIZE))) {
        this.climbing = false;
      }
      this.handleActions(input, run, callbacks);
      return;
    }

    // Horizontal movement
    const maxSpeed = this.inWeb
      ? 0.7
      : this.ducking
        ? 0.9
        : sprinting
          ? 2.85
          : 2.15;
    const accel = this.onGround ? (this.onIce && !run.spikeShoes ? 0.14 : 0.45) : 0.28;

    if (dirX !== 0) {
      this.vx += dirX * accel;
      if (Math.abs(this.vx) > maxSpeed) {
        this.vx = Math.sign(this.vx) * Math.max(maxSpeed, Math.abs(this.vx) * 0.9);
      }
    } else {
      const fric = this.onGround
        ? this.onIce && !run.spikeShoes
          ? ICE_FRICTION
          : GROUND_FRICTION
        : AIR_FRICTION;
      this.vx *= fric;
      if (Math.abs(this.vx) < 0.05) this.vx = 0;
    }

    // Coyote time (generous 0.14s so stepping off ledges & ladder tops feels crisp)
    if (this.onGround) {
      this.coyoteTimer = 0.14;
      this.jetFuel = 1.0;
    } else if (this.coyoteTimer > 0) {
      this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
    }

    // Drop through one-way platform or ladder top: Down + Jump
    let startedDrop = false;
    if (moveD && input.buffered('jump') && this.onGround) {
      const belowTy = Math.floor((this.y + this.hh + 2) / TILE_SIZE);
      const leftTx = Math.floor((this.x - this.hw + 1) / TILE_SIZE);
      const rightTx = Math.floor((this.x + this.hw - 1) / TILE_SIZE);
      const onSolid = map.isSolid(leftTx, belowTy) || map.isSolid(rightTx, belowTy);
      const onOneWay =
        map.isPlatform(leftTx, belowTy) ||
        map.isPlatform(rightTx, belowTy) ||
        map.isLadderTop(leftTx, belowTy) ||
        map.isLadderTop(rightTx, belowTy);
      if (onOneWay && !onSolid) {
        input.consumeBuffer('jump');
        startedDrop = true;
        this.dropThroughTimer = 0.2;
        this.y += 4;
        this.vy = 1.4;
        this.onGround = false;
        this.coyoteTimer = 0;
      }
    }

    // Jump
    if (!startedDrop && input.buffered('jump') && (this.coyoteTimer > 0 || this.wallClinging || this.inWater)) {
      input.consumeBuffer('jump');
      this.vy = run.springShoes ? -6.45 : -5.45;
      if (this.wallClinging && !this.onGround) {
        this.vx = -this.facing * 2.5;
        this.wallClinging = false;
      }
      this.coyoteTimer = 0;
      this.onGround = false;
      this.wasFalling = false;
      callbacks.onJump();
    }

    // Variable jump height
    if (input.justReleased('jump') && this.vy < -2.2) {
      this.vy *= 0.55;
    }

    // Jetpack & Cape in mid-air
    let grav = this.inWater ? GRAVITY * 0.45 : this.inWeb ? GRAVITY * 0.2 : GRAVITY;
    if (!this.onGround && input.down('jump')) {
      if (run.jetpack && this.jetFuel > 0 && this.vy > -2.8) {
        this.vy = Math.max(-3.0, this.vy - 0.56);
        this.jetFuel = Math.max(0, this.jetFuel - dt * 0.85);
        this.wasFalling = false;
        callbacks.onJetpackFlame();
      } else if (run.cape && this.vy > 1.1) {
        this.vy = 1.1;
        this.wasFalling = false;
      }
    }

    this.vy = Math.min(this.inWeb ? 1.0 : this.inWater ? 2.4 : MAX_FALL_SPEED, this.vy + grav);

    // Track fall start for fall damage
    if (!this.onGround && this.vy > 0.6) {
      if (!this.wasFalling) {
        this.wasFalling = true;
        this.fallStartY = this.y;
      }
    }

    const wasOnGround = this.onGround;
    moveBody(this, map, this.dropThroughTimer > 0, true);

    // Check bounce spring tile
    const curTx = Math.floor(this.x / TILE_SIZE);
    const curTy = Math.floor((this.y + this.hh - 1) / TILE_SIZE);
    if (map.get(curTx, curTy) === Tile.SPRING && this.vy >= 0) {
      this.vy = -7.6;
      this.onGround = false;
      this.wasFalling = false;
      callbacks.onSpringBounce();
    }

    // Landing fall damage check (Spring Shoes, Cape, Jetpack, and Water negate fall damage!)
    if (this.onGround && !wasOnGround && this.wasFalling) {
      const fallTiles = (this.y - this.fallStartY) / TILE_SIZE;
      if (fallTiles > 7.5 && !run.springShoes && !run.cape && !run.jetpack && !this.inWater) {
        callbacks.onFallDamage(1);
      }
      this.wasFalling = false;
    }

    // Climbing Gloves wall cling
    this.wallClinging = false;
    if (run.climbingGloves && !this.onGround && this.hitWall !== 0 && dirX === this.hitWall && this.vy > 0) {
      this.wallClinging = true;
      this.vy = Math.min(this.vy, 0.5);
      this.wasFalling = false;
    }

    // Ledge Grab detection (Spelunky signature feel!)
    if (!this.onGround && !this.wallClinging && this.vy >= 0 && dirX !== 0 && !moveD) {
      const checkTx = Math.floor((this.x + dirX * (this.hw + 3)) / TILE_SIZE);
      const headTy = Math.floor((this.y - this.hh) / TILE_SIZE);
      const grabTy = headTy;
      // Block at chest/head height is solid, block directly above it is air, and player's top is near the ledge top
      if (map.isSolid(checkTx, grabTy) && !map.isSolid(checkTx, grabTy - 1)) {
        const ledgeTopY = grabTy * TILE_SIZE;
        const dy = this.y - this.hh - ledgeTopY;
        if (dy >= -5 && dy <= 6) {
          this.ledgeGrabbing = true;
          this.ledgeDir = dirX;
          this.facing = dirX;
          this.y = ledgeTopY + this.hh;
          this.x = dirX > 0 ? checkTx * TILE_SIZE - this.hw - 0.2 : (checkTx + 1) * TILE_SIZE + this.hw + 0.2;
          this.vx = 0;
          this.vy = 0;
          this.wasFalling = false;
          callbacks.onLedgeGrab();
        }
      }
    }

    this.handleActions(input, run, callbacks);

    // Sync carried item or carried stunned enemy position
    if (this.carried) {
      this.carried.x = this.x + this.facing * 6;
      this.carried.y = this.y + (this.ducking ? 2 : -1);
      this.carried.vx = 0;
      this.carried.vy = 0;
      this.carried.facing = this.facing;
    }
    if (this.carriedEnemy) {
      if (!this.carriedEnemy.alive) {
        this.carriedEnemy = null;
      } else {
        this.carriedEnemy.x = this.x + this.facing * 6;
        this.carriedEnemy.y = this.y + (this.ducking ? 2 : -2);
        this.carriedEnemy.vx = 0;
        this.carriedEnemy.vy = 0;
        this.carriedEnemy.facing = this.facing;
        this.carriedEnemy.state = 'stun';
        this.carriedEnemy.timer = 0;
      }
    }
  }

  private handleActions(
    input: Input,
    run: RunState,
    callbacks: {
      onWhip: () => void;
      onBomb: () => void;
      onRope: (dropDown: boolean) => void;
      onThrow: (item: PickupEntity) => void;
      onTryPickup: () => boolean;
      onUseTool: () => void;
    }
  ): void {
    // Whip / Pickup / Throw / Use Held Tool
    if (input.justPressed('whip')) {
      if (this.carriedEnemy) {
        const ce = this.carriedEnemy;
        this.carriedEnemy = null;
        if (input.down('down') && this.onGround) {
          ce.vx = this.facing * 0.5;
          ce.vy = 0;
        } else {
          ce.vx = this.facing * 4.6 + this.vx * 0.35;
          ce.vy = input.down('up') ? -4.2 : -2.0;
        }
        ce.state = 'stun';
        ce.timer = 0;
        callbacks.onWhip();
      } else if (this.carried) {
        const item = this.carried;
        this.carried = null;
        item.carried = false;
        if (input.down('down') && this.onGround) {
          // Gently set down
          item.vx = this.facing * 0.6;
          item.vy = 0;
          item.thrown = false;
        } else {
          item.vx = this.facing * 4.8 + this.vx * 0.35;
          item.vy = input.down('up') ? -4.2 : -1.8;
          item.thrown = true;
          item.throwTimer = 0.6;
        }
        callbacks.onThrow(item);
      } else if (input.down('down') && this.onGround && callbacks.onTryPickup()) {
        // Picked up an object!
      } else if (run.heldTool && this.weaponCooldown <= 0) {
        callbacks.onUseTool();
      } else if (this.whipTimer <= 0) {
        this.whipTimer = 0.24;
        this.whipHitSet.clear();
        callbacks.onWhip();
      }
    }

    // Bomb
    if (input.justPressed('bomb') && run.bombs > 0) {
      run.bombs--;
      callbacks.onBomb();
    }

    // Rope
    if (input.justPressed('rope') && run.ropes > 0) {
      run.ropes--;
      callbacks.onRope(input.down('down') && this.onGround);
    }
  }
}
