/**
 * NeoLight VM & JavaScript Compiler
 * Branch: NeoLight-renderer-vm
 */

class NeoLightVM {
  constructor(renderer) {
    this.renderer = renderer;
    this.targets = [];
    this.compiledThreads = [];
    this.variables = {};
    this.isRunning = false;
    this.fps = 60;
    this.turboMode = true;
    this.zeroInputLag = true;
    
    // Input state buffer for 0ms polling
    this.inputState = {
      keys: new Set(),
      mouseX: 0,
      mouseY: 0,
      mouseDown: false
    };

    this._bindZeroLagInputs();
  }

  _bindZeroLagInputs() {
    window.addEventListener('keydown', (e) => {
      this.inputState.keys.add(e.key.toLowerCase());
      if (this.zeroInputLag) this._triggerHatBlocks('event_whenkeypressed', e.key.toLowerCase());
    }, { passive: true });

    window.addEventListener('keyup', (e) => {
      this.inputState.keys.delete(e.key.toLowerCase());
    }, { passive: true });
  }

  /**
   * Loads an unpacked SB3 project.json object
   */
  loadProject(projectJson) {
    this.stop();
    this.targets = projectJson.targets || [];
    this.compiledThreads = [];
    this._compileAllTargets();
  }

  /**
   * Compiles Scratch block ASTs into raw JS functions for native V8 execution speed
   */
  _compileAllTargets() {
    this.targets.forEach((target, targetIndex) => {
      const blocks = target.blocks;
      
      // Initialize target runtime state
      target.runtime = {
        x: target.x || 0,
        y: target.y || 0,
        direction: target.direction || 90,
        size: target.size || 100,
        visible: target.visible !== false,
        costumeIndex: target.currentCostume || 0
      };

      // Find all top-level hat blocks
      for (const [blockId, block] of Object.entries(blocks)) {
        if (block.topLevel) {
          const jsBody = this._compileBlockChain(block.next, blocks);
          const compiledFn = new Function('target', 'vm', 'runtime', `
            "use strict";
            ${jsBody}
          `);

          this.compiledThreads.push({
            hatOpcode: block.opcode,
            fields: block.fields || {},
            target: target,
            execute: compiledFn
          });
        }
      }
    });
  }

  /**
   * Recursively translates Scratch blocks into raw JavaScript strings
   */
  _compileBlockChain(startBlockId, blocks) {
    let code = '';
    let currentId = startBlockId;

    while (currentId && blocks[currentId]) {
      const block = blocks[currentId];
      code += this._compileSingleBlock(block, blocks) + '\n';
      currentId = block.next;
    }

    return code;
  }

  _compileSingleBlock(block, blocks) {
    const inputs = block.inputs || {};

    switch (block.opcode) {
      case 'motion_movesteps': {
        const steps = this._extractInputValue(inputs.STEPS, blocks, 10);
        return `
          const rad = (90 - runtime.direction) * (Math.PI / 180);
          runtime.x += Math.cos(rad) * (${steps});
          runtime.y += Math.sin(rad) * (${steps});
        `;
      }
      case 'motion_turnright': {
        const degrees = this._extractInputValue(inputs.DEGREES, blocks, 15);
        return `runtime.direction = (runtime.direction + (${degrees})) % 360;`;
      }
      case 'motion_turnleft': {
        const degrees = this._extractInputValue(inputs.DEGREES, blocks, 15);
        return `runtime.direction = (runtime.direction - (${degrees})) % 360;`;
      }
      case 'motion_gotoxy': {
        const x = this._extractInputValue(inputs.X, blocks, 0);
        const y = this._extractInputValue(inputs.Y, blocks, 0);
        return `runtime.x = (${x}); runtime.y = (${y});`;
      }
      case 'control_repeat': {
        const times = this._extractInputValue(inputs.TIMES, blocks, 10);
        const substackId = inputs.SUBSTACK ? inputs.SUBSTACK[1] : null;
        const innerCode = this._compileBlockChain(substackId, blocks);
        return `
          for (let i = 0; i < (${times}); i++) {
            ${innerCode}
          }
        `;
      }
      case 'control_forever': {
        const substackId = inputs.SUBSTACK ? inputs.SUBSTACK[1] : null;
        const innerCode = this._compileBlockChain(substackId, blocks);
        // Compiled as a per-tick step to avoid freezing the browser thread
        return `
          // Forever loop body executed each VM tick
          ${innerCode}
        `;
      }
      default:
        return `/* Unsupported opcode: ${block.opcode} */`;
    }
  }

  _extractInputValue(inputArray, blocks, fallback) {
    if (!inputArray) return fallback;
    const val = inputArray[1];
    if (Array.isArray(val)) {
      return Number(val[1]) || 0;
    }
    if (typeof val === 'string' && blocks[val]) {
      return this._compileReporter(blocks[val], blocks);
    }
    return fallback;
  }

  _compileReporter(block, blocks) {
    const inputs = block.inputs || {};
    switch (block.opcode) {
      case 'operator_add':
        return `(${this._extractInputValue(inputs.NUM1, blocks, 0)} + ${this._extractInputValue(inputs.NUM2, blocks, 0)})`;
      case 'operator_multiply':
        return `(${this._extractInputValue(inputs.NUM1, blocks, 0)} * ${this._extractInputValue(inputs.NUM2, blocks, 0)})`;
      case 'motion_xposition':
        return `runtime.x`;
      case 'motion_yposition':
        return `runtime.y`;
      default:
        return `0`;
    }
  }

  _triggerHatBlocks(opcode, keyFilter = null) {
    for (const thread of this.compiledThreads) {
      if (thread.hatOpcode === opcode) {
        thread.execute(thread.target, this, thread.target.runtime);
      }
    }
  }

  start() {
    if (this.isRunning) return;
    this.isRunning = true;
    this._triggerHatBlocks('event_whenflagclicked');
    this._loop();
  }

  stop() {
    this.isRunning = false;
  }

  _loop() {
    if (!this.isRunning) return;

    // Step continuous threads & render immediately
    for (const thread of this.compiledThreads) {
      if (thread.hatOpcode === 'event_whenflagclicked') {
        thread.execute(thread.target, this, thread.target.runtime);
      }
    }

    if (this.renderer) {
      this.renderer.draw(this.targets);
    }

    if (this.turboMode) {
      // High-frequency scheduling for ultra-low latency
      MessageChannel ? this._scheduleImmediate() : requestAnimationFrame(() => this._loop());
    } else {
      requestAnimationFrame(() => this._loop());
    }
  }

  _scheduleImmediate() {
    const channel = new MessageChannel();
    channel.port1.onmessage = () => this._loop();
    channel.port2.postMessage(null);
  }
}

export default NeoLightVM;
        
