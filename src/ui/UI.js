const REGIONS_NAME = [
  'The Garden Edge',
  'The Mushroom Grove',
  'The Deep Forest',
  'The Fallen Woods',
  'The Streamlands',
  'The Twilight Forest',
  'The Ancient Forest',
  'The Wild Canopy',
  'The Forest Boundary',
  'The Way Home',
];

const MEMORY_ICONS = ['🌿', '✨', '🪲', '🐝'];

function createElement(tagName, className, text) {
  const element = document.createElement(tagName);
  if (className) element.className = className;
  if (text !== undefined && text !== null) element.textContent = text;
  return element;
}

function createButton(className, text, ariaLabel) {
  const button = createElement('button', className, text);
  button.type = 'button';
  if (ariaLabel) button.setAttribute('aria-label', ariaLabel);
  // Blur after click so Space cannot re-trigger a focused button during gameplay.
  button.addEventListener('click', (e) => {
    e.currentTarget.blur();
  });
  return button;
}

function dewCountForStage(save, stageId) {
  if (!save || !save.dew || typeof save.dew !== 'object') return null;
  const value = save.dew[stageId] !== undefined ? save.dew[stageId] : save.dew[String(stageId)];
  if (value === undefined || value === null) return null;
  if (Array.isArray(value)) return value.length;
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'object') return Object.keys(value).length;
  return null;
}

export class UI {
  constructor(callbacks = {}) {
    this.callbacks = callbacks || {};
    this._muted = false;
    this._reducedMotion = false;
    this._lastSave = null;
    this._toastTimer = null;
    this._lastSensitivitySent = null;

    const existingRoot = document.getElementById('ui-root');
    if (existingRoot) {
      this._root = existingRoot;
    } else {
      this._root = createElement('div', '');
      this._root.id = 'ui-root';
      document.body.appendChild(this._root);
    }

    const loadingElement = document.getElementById('loading');
    if (loadingElement) {
      loadingElement.setAttribute('role', 'status');
      loadingElement.setAttribute('aria-live', 'polite');
    }

    const toggleMuted = () => {
      const next = !this._muted;
      this.setMuted(next);
      if (typeof this.callbacks.onSetMuted === 'function') this.callbacks.onSetMuted(next);
    };

    const toggleReducedMotion = () => {
      const next = !this._reducedMotion;
      this.setReducedMotion(next);
      if (typeof this.callbacks.onSetReducedMotion === 'function') {
        this.callbacks.onSetReducedMotion(next);
      }
    };

    const sendSensitivity = (value) => {
      const parsed = Number.parseFloat(value);
      if (!Number.isFinite(parsed)) return;
      const clamped = Math.min(2, Math.max(0.4, parsed));
      this._sensitivityValue.textContent = clamped.toFixed(1);
      if (clamped === this._lastSensitivitySent) return;
      this._lastSensitivitySent = clamped;
      if (typeof this.callbacks.onSetSensitivity === 'function') {
        this.callbacks.onSetSensitivity(clamped);
      }
    };

    // ----- Title screen -------------------------------------------------
    this._titleScreen = createElement('div', 'title-screen hidden');
    const titlePanel = createElement('section', 'panel title-panel');
    titlePanel.setAttribute('aria-label', 'Little Spider title screen');

    const titleIcon = createElement('div', 'title-icon', '🕷️');
    titleIcon.setAttribute('aria-hidden', 'true');

    const gameTitle = createElement('h1', 'game-title', 'LITTLE SPIDER');
    const gameSubtitle = createElement('p', 'game-subtitle', '— THE LONG WAY HOME —');
    const tagline = createElement(
      'p',
      'title-tagline',
      'A tiny spider. A vast forest. One long way home.'
    );

    const titleActions = createElement('nav', 'title-actions');
    titleActions.setAttribute('aria-label', 'Main menu');

    this._continueButton = createButton('btn btn-primary hidden', 'Continue', 'Continue your journey');
    this._continueButton.disabled = true;
    this._continueButton.addEventListener('click', () => {
      if (typeof this.callbacks.onContinue === 'function') this.callbacks.onContinue();
    });

    const playButton = createButton('btn btn-primary', 'Play', 'Start a new game');
    playButton.addEventListener('click', () => {
      if (typeof this.callbacks.onPlay === 'function') this.callbacks.onPlay();
    });

    const titleLevelsButton = createButton('btn', 'Level Select', 'Open level select');
    titleLevelsButton.addEventListener('click', () => {
      if (typeof this.callbacks.onOpenLevels === 'function') this.callbacks.onOpenLevels();
    });

    const titleMemoriesButton = createButton('btn', 'Forest Memories 📖', 'Open Forest Memories');
    titleMemoriesButton.addEventListener('click', () => {
      this.callbacks.onOpenMemories?.();
    });

    titleActions.appendChild(this._continueButton);
    titleActions.appendChild(playButton);
    titleActions.appendChild(titleLevelsButton);
    titleActions.appendChild(titleMemoriesButton);

    const settingsPanel = createElement('section', 'settings-panel');
    settingsPanel.setAttribute('aria-label', 'Settings');
    const settingsTitle = createElement('h2', 'settings-title', 'Settings');

    const soundRow = createElement('div', 'settings-row');
    this._titleSoundButton = createButton('btn btn-small settings-toggle', 'Sound: On', 'Toggle sound');
    this._titleSoundButton.addEventListener('click', toggleMuted);
    soundRow.appendChild(this._titleSoundButton);

    const reducedMotionRow = createElement('div', 'settings-row reduced-motion-row');
    this._titleReducedMotionButton = createButton(
      'btn btn-small settings-toggle',
      'Reduced motion: Off',
      'Toggle reduced motion'
    );
    this._titleReducedMotionButton.addEventListener('click', toggleReducedMotion);
    reducedMotionRow.appendChild(this._titleReducedMotionButton);

    const qualityRow = createElement('div', 'settings-row');
    const qualityLabel = createElement('label', 'settings-label', 'Quality');
    qualityLabel.htmlFor = 'ui-quality-select';
    this._qualitySelect = createElement('select', 'settings-select');
    this._qualitySelect.id = 'ui-quality-select';
    this._qualitySelect.setAttribute('aria-label', 'Graphics quality');
    const qualityOptions = [
      ['high', 'High'],
      ['medium', 'Medium'],
      ['low', 'Low'],
    ];
    for (const [value, label] of qualityOptions) {
      const option = createElement('option', '', label);
      option.value = value;
      this._qualitySelect.appendChild(option);
    }
    this._qualitySelect.value = 'high';
    this._qualitySelect.addEventListener('change', () => {
      if (typeof this.callbacks.onSetQuality === 'function') {
        this.callbacks.onSetQuality(this._qualitySelect.value);
      }
    });
    qualityRow.appendChild(qualityLabel);
    qualityRow.appendChild(this._qualitySelect);

    const sensitivityRow = createElement('div', 'settings-row');
    const sensitivityLabel = createElement('label', 'settings-label', 'Sensitivity');
    sensitivityLabel.htmlFor = 'ui-sensitivity-range';
    const sensitivityControl = createElement('div', 'settings-control');
    this._sensitivityRange = createElement('input', 'sensitivity-slider');
    this._sensitivityRange.id = 'ui-sensitivity-range';
    this._sensitivityRange.type = 'range';
    this._sensitivityRange.min = '0.4';
    this._sensitivityRange.max = '2';
    this._sensitivityRange.step = '0.1';
    this._sensitivityRange.value = '1';
    this._sensitivityRange.setAttribute('aria-label', 'Mouse sensitivity');
    this._sensitivityValue = createElement('span', 'sensitivity-value', '1.0');
    this._sensitivityRange.addEventListener('input', () => sendSensitivity(this._sensitivityRange.value));
    this._sensitivityRange.addEventListener('change', () => sendSensitivity(this._sensitivityRange.value));
    sensitivityControl.appendChild(this._sensitivityRange);
    sensitivityControl.appendChild(this._sensitivityValue);
    sensitivityRow.appendChild(sensitivityLabel);
    sensitivityRow.appendChild(sensitivityControl);

    settingsPanel.appendChild(settingsTitle);
    settingsPanel.appendChild(soundRow);
    settingsPanel.appendChild(reducedMotionRow);
    settingsPanel.appendChild(qualityRow);
    settingsPanel.appendChild(sensitivityRow);

    const titleHint = createElement(
      'p',
      'title-controls-hint',
      'WASD move · Space jump · Hold LMB to swing · Shift boost'
    );

    titlePanel.appendChild(titleIcon);
    titlePanel.appendChild(gameTitle);
    titlePanel.appendChild(gameSubtitle);
    titlePanel.appendChild(tagline);
    titlePanel.appendChild(titleActions);
    titlePanel.appendChild(settingsPanel);
    titlePanel.appendChild(titleHint);
    this._titleScreen.appendChild(titlePanel);

    // ----- HUD ----------------------------------------------------------
    this._hud = createElement('div', 'hud hidden');
    this._hud.setAttribute('aria-label', 'Heads-up display');

    this._hudStagePill = createElement('div', 'hud-pill hud-stage', 'Stage 1/100');
    this._hudStagePill.setAttribute('aria-live', 'off');

    const hudTopRight = createElement('div', 'hud-top-right');
    this._hudDewPill = createElement('div', 'hud-pill hud-dew');
    this._hudDewPill.setAttribute('aria-live', 'off');
    this._hudDewTotal = createElement('span', 'hud-dew-total', '💧 0');
    this._hudDewStage = createElement('span', 'hud-dew-stage hidden', '0/0');
    this._hudDewPill.appendChild(this._hudDewTotal);
    this._hudDewPill.appendChild(this._hudDewStage);

    this._hudMuteButton = createButton('hud-mute-btn', '🔊', 'Mute sound');
    this._hudMuteButton.addEventListener('click', toggleMuted);

    hudTopRight.appendChild(this._hudDewPill);
    hudTopRight.appendChild(this._hudMuteButton);

    this._interactionPrompt = createElement('div', 'interaction-prompt hidden', '');
    this._interactionPrompt.setAttribute('aria-live', 'polite');

    const hudControlsHint = createElement(
      'div',
      'hud-controls-hint',
      'WASD move · Space jump · Hold LMB to swing · Shift boost · E interact'
    );

    this._hud.appendChild(this._hudStagePill);
    this._hud.appendChild(hudTopRight);
    this._hud.appendChild(this._interactionPrompt);
    this._hud.appendChild(hudControlsHint);

    // ----- Toast --------------------------------------------------------
    this._toastArea = createElement('div', 'toast-area');
    this._toastArea.setAttribute('aria-live', 'polite');
    this._toast = createElement('div', 'toast hidden');
    this._toastTitle = createElement('div', 'toast-title', '');
    this._toastSubtitle = createElement('div', 'toast-subtitle hidden', '');
    this._toast.appendChild(this._toastTitle);
    this._toast.appendChild(this._toastSubtitle);
    this._toastArea.appendChild(this._toast);

    // ----- Pause overlay ------------------------------------------------
    this._pauseOverlay = createElement('div', 'ui-overlay pause-overlay hidden');
    const pausePanel = createElement('section', 'panel overlay-panel');
    pausePanel.setAttribute('role', 'dialog');
    pausePanel.setAttribute('aria-modal', 'true');
    pausePanel.setAttribute('aria-label', 'Paused');

    const pauseTitle = createElement('h2', 'overlay-title', 'Paused');
    const pauseSub = createElement('p', 'overlay-sub', 'The forest will wait for you.');

    const pauseActions = createElement('div', 'overlay-actions');
    const resumeButton = createButton('btn btn-primary', 'Resume', 'Resume the game');
    resumeButton.addEventListener('click', () => {
      if (typeof this.callbacks.onResume === 'function') this.callbacks.onResume();
    });
    const restartButton = createButton('btn', 'Restart Stage', 'Restart the current stage');
    restartButton.addEventListener('click', () => {
      if (typeof this.callbacks.onRestart === 'function') this.callbacks.onRestart();
    });
    const pauseLevelsButton = createButton('btn', 'Level Select', 'Open level select');
    pauseLevelsButton.addEventListener('click', () => {
      if (typeof this.callbacks.onOpenLevels === 'function') this.callbacks.onOpenLevels();
    });
    const pauseMemoriesButton = createButton('btn', 'Forest Memories 📖', 'Open Forest Memories');
    pauseMemoriesButton.addEventListener('click', () => {
      this.callbacks.onOpenMemories?.();
    });
    const pauseTitleButton = createButton('btn', 'Title', 'Return to the title screen');
    pauseTitleButton.addEventListener('click', () => {
      if (typeof this.callbacks.onQuitToTitle === 'function') this.callbacks.onQuitToTitle();
    });
    this._pauseSoundButton = createButton('btn btn-small', 'Sound: On', 'Toggle sound');
    this._pauseSoundButton.addEventListener('click', toggleMuted);
    this._pauseReducedMotionButton = createButton(
      'btn btn-small',
      'Reduced motion: Off',
      'Toggle reduced motion'
    );
    this._pauseReducedMotionButton.addEventListener('click', toggleReducedMotion);

    pauseActions.appendChild(resumeButton);
    pauseActions.appendChild(restartButton);
    pauseActions.appendChild(pauseLevelsButton);
    pauseActions.appendChild(pauseMemoriesButton);
    pauseActions.appendChild(pauseTitleButton);
    pauseActions.appendChild(this._pauseSoundButton);
    pauseActions.appendChild(this._pauseReducedMotionButton);

    pausePanel.appendChild(pauseTitle);
    pausePanel.appendChild(pauseSub);
    pausePanel.appendChild(pauseActions);
    this._pauseOverlay.appendChild(pausePanel);

    // ----- Stage complete overlay ---------------------------------------
    this._completeOverlay = createElement('div', 'ui-overlay complete-overlay hidden');
    const completePanel = createElement('section', 'panel overlay-panel');
    completePanel.setAttribute('role', 'dialog');
    completePanel.setAttribute('aria-modal', 'true');
    completePanel.setAttribute('aria-label', 'Stage complete');

    const completeFlower = createElement('div', 'complete-flower', '🌸');
    completeFlower.setAttribute('aria-hidden', 'true');
    this._completeHeading = createElement('h2', 'overlay-title', 'Stage Complete!');
    this._completeFinale = createElement(
      'p',
      'complete-finale hidden',
      'From the garden edge to the porch light, you swung all the way across the forest — and found your human waiting at home.'
    );
    this._completeStats = createElement('p', 'complete-stats', '');

    const completeActions = createElement('div', 'overlay-actions');
    this._nextStageButton = createButton('btn btn-primary', 'Next Stage', 'Continue to the next stage');
    this._nextStageButton.addEventListener('click', () => {
      if (typeof this.callbacks.onNextStage === 'function') this.callbacks.onNextStage();
    });
    const replayButton = createButton('btn', 'Replay', 'Replay this stage');
    replayButton.addEventListener('click', () => {
      if (typeof this.callbacks.onReplayStage === 'function') this.callbacks.onReplayStage();
    });
    const completeLevelsButton = createButton('btn', 'Level Select', 'Open level select');
    completeLevelsButton.addEventListener('click', () => {
      if (typeof this.callbacks.onOpenLevels === 'function') this.callbacks.onOpenLevels();
    });
    const completeTitleButton = createButton('btn', 'Title', 'Return to the title screen');
    completeTitleButton.addEventListener('click', () => {
      if (typeof this.callbacks.onQuitToTitle === 'function') this.callbacks.onQuitToTitle();
    });

    completeActions.appendChild(this._nextStageButton);
    completeActions.appendChild(replayButton);
    completeActions.appendChild(completeLevelsButton);
    completeActions.appendChild(completeTitleButton);

    completePanel.appendChild(completeFlower);
    completePanel.appendChild(this._completeHeading);
    completePanel.appendChild(this._completeFinale);
    completePanel.appendChild(this._completeStats);
    completePanel.appendChild(completeActions);
    this._completeOverlay.appendChild(completePanel);

    // ----- Level select overlay -----------------------------------------
    this._levelOverlay = createElement('div', 'ui-overlay level-overlay hidden');
    const levelPanel = createElement('section', 'panel level-panel');
    levelPanel.setAttribute('role', 'dialog');
    levelPanel.setAttribute('aria-modal', 'true');
    levelPanel.setAttribute('aria-label', 'Choose a stage');

    const levelHeader = createElement('div', 'level-header');
    const levelTitle = createElement('h2', 'level-title', 'Choose Your Stage');
    const backButton = createButton('btn btn-small back-btn', '← Back', 'Go back');
    backButton.addEventListener('click', () => {
      this.hideLevelSelect();
      if (typeof this.callbacks.onBackFromLevels === 'function') {
        this.callbacks.onBackFromLevels();
      }
    });
    levelHeader.appendChild(levelTitle);
    levelHeader.appendChild(backButton);

    this._levelScroll = createElement('div', 'level-scroll');

    levelPanel.appendChild(levelHeader);
    levelPanel.appendChild(this._levelScroll);
    this._levelOverlay.appendChild(levelPanel);

    // ----- Forest Memories overlay --------------------------------------
    this._memoriesOverlay = createElement('div', 'ui-overlay memories-overlay hidden');
    const memoriesPanel = createElement('section', 'panel level-panel memories-panel');
    memoriesPanel.setAttribute('role', 'dialog');
    memoriesPanel.setAttribute('aria-modal', 'true');
    memoriesPanel.setAttribute('aria-label', 'Forest Memories');

    const memoriesHeader = createElement('div', 'level-header memories-header');
    const memoriesTitle = createElement('h2', 'level-title memories-title', 'Forest Memories');
    this._memoriesBackButton = createButton(
      'btn btn-small back-btn memories-back-btn',
      'Back',
      'Close Forest Memories'
    );
    this._memoriesBackButton.addEventListener('click', () => {
      this.hideMemories();
      this.callbacks.onCloseMemories?.();
    });
    memoriesHeader.appendChild(memoriesTitle);
    memoriesHeader.appendChild(this._memoriesBackButton);

    this._memoriesScroll = createElement('div', 'level-scroll memories-scroll');
    this._memoriesList = createElement('div', 'memories-list');
    this._memoriesScroll.appendChild(this._memoriesList);

    memoriesPanel.appendChild(memoriesHeader);
    memoriesPanel.appendChild(this._memoriesScroll);
    this._memoriesOverlay.appendChild(memoriesPanel);

    this._root.appendChild(this._hud);
    this._root.appendChild(this._titleScreen);
    this._root.appendChild(this._pauseOverlay);
    this._root.appendChild(this._completeOverlay);
    this._root.appendChild(this._levelOverlay);
    this._root.appendChild(this._memoriesOverlay);
    this._root.appendChild(this._toastArea);

    this.setMuted(false);
    this.setReducedMotion(false);
  }

  showTitle(save) {
    const data = save || null;
    this._lastSave = data;

    if (data && typeof data.muted === 'boolean') this.setMuted(data.muted);

    this.setReducedMotion(Boolean(data && data.reducedMotion));

    if (data && (data.quality === 'high' || data.quality === 'medium' || data.quality === 'low')) {
      this._qualitySelect.value = data.quality;
    }

    if (data && typeof data.sensitivity === 'number' && Number.isFinite(data.sensitivity)) {
      const clamped = Math.min(2, Math.max(0.4, data.sensitivity));
      this._sensitivityRange.value = String(clamped);
      this._sensitivityValue.textContent = clamped.toFixed(1);
      this._lastSensitivitySent = clamped;
    }

    const unlockedStage = data && typeof data.unlockedStage === 'number' ? data.unlockedStage : 1;
    const completed = data && Array.isArray(data.completed) ? data.completed : [];
    const hasProgress = unlockedStage > 1 || completed.length > 0;
    this._continueButton.classList.toggle('hidden', !hasProgress);
    this._continueButton.disabled = !hasProgress;

    this._hud.classList.add('hidden');
    this._pauseOverlay.classList.add('hidden');
    this._completeOverlay.classList.add('hidden');
    this._levelOverlay.classList.add('hidden');
    this._memoriesOverlay.classList.add('hidden');
    this._interactionPrompt.classList.add('hidden');
    this._interactionPrompt.textContent = '';
    this._toast.classList.remove('toast-show');
    this._toast.classList.add('hidden');
    if (this._toastTimer) {
      clearTimeout(this._toastTimer);
      this._toastTimer = null;
    }

    this._titleScreen.classList.remove('hidden');
  }

  showHUD() {
    this._titleScreen.classList.add('hidden');
    this._pauseOverlay.classList.add('hidden');
    this._completeOverlay.classList.add('hidden');
    this._levelOverlay.classList.add('hidden');
    this._memoriesOverlay.classList.add('hidden');
    this._hud.classList.remove('hidden');
  }

  hideAll() {
    this._titleScreen.classList.add('hidden');
    this._hud.classList.add('hidden');
    this._pauseOverlay.classList.add('hidden');
    this._completeOverlay.classList.add('hidden');
    this._levelOverlay.classList.add('hidden');
    this._memoriesOverlay.classList.add('hidden');
    this._interactionPrompt.classList.add('hidden');
    this._interactionPrompt.textContent = '';
    this._toast.classList.remove('toast-show');
    this._toast.classList.add('hidden');
    if (this._toastTimer) {
      clearTimeout(this._toastTimer);
      this._toastTimer = null;
    }
  }

  updateHUD(data = {}) {
    const { stageId, totalStages, regionName, dew, stageDew, stageDewTotal } = data || {};

    const stageParts = [];
    if (stageId !== undefined && stageId !== null) {
      stageParts.push(
        totalStages !== undefined && totalStages !== null
          ? `Stage ${stageId}/${totalStages}`
          : `Stage ${stageId}`
      );
    }
    if (regionName) stageParts.push(String(regionName));
    if (stageParts.length > 0) this._hudStagePill.textContent = stageParts.join(' · ');

    this._hudDewTotal.textContent = `💧 ${dew === undefined || dew === null ? 0 : dew}`;

    if (stageDewTotal === undefined || stageDewTotal === null) {
      this._hudDewStage.classList.add('hidden');
      this._hudDewStage.textContent = '';
    } else {
      this._hudDewStage.classList.remove('hidden');
      this._hudDewStage.textContent = `${stageDew === undefined || stageDew === null ? 0 : stageDew}/${stageDewTotal}`;
    }
  }

  toast(title, subtitle) {
    const titleText = title === undefined || title === null ? '' : String(title);
    const subtitleText = subtitle === undefined || subtitle === null ? '' : String(subtitle);

    if (!titleText && !subtitleText) {
      this._toast.classList.remove('toast-show');
      this._toast.classList.add('hidden');
      if (this._toastTimer) {
        clearTimeout(this._toastTimer);
        this._toastTimer = null;
      }
      return;
    }

    this._toastTitle.textContent = titleText;
    this._toastTitle.classList.toggle('hidden', !titleText);
    this._toastSubtitle.textContent = subtitleText;
    this._toastSubtitle.classList.toggle('hidden', !subtitleText);

    if (this._toastTimer) clearTimeout(this._toastTimer);
    this._toast.classList.remove('hidden');
    this._toast.classList.remove('toast-show');
    void this._toast.offsetWidth;
    this._toast.classList.add('toast-show');

    this._toastTimer = setTimeout(() => {
      this._toast.classList.remove('toast-show');
      this._toast.classList.add('hidden');
      this._toastTimer = null;
    }, 3400);
  }

  showPause(save) {
    const data = save !== undefined && save !== null ? save : this._lastSave;
    if (data) this.setReducedMotion(Boolean(data.reducedMotion));
    this._pauseOverlay.classList.remove('hidden');
  }

  hidePause() {
    this._pauseOverlay.classList.add('hidden');
  }

  showComplete(data = {}) {
    const { stageId, isFinal, dewCollected, dewTotal } = data || {};
    const finalStage = Boolean(isFinal);
    const collected = dewCollected === undefined || dewCollected === null ? 0 : dewCollected;
    const total = dewTotal === undefined || dewTotal === null ? 0 : dewTotal;

    this._completeHeading.textContent = finalStage ? 'You Made It Home 🏡' : 'Stage Complete!';
    this._completeFinale.classList.toggle('hidden', !finalStage);
    this._nextStageButton.classList.toggle('hidden', finalStage);

    const stageText =
      stageId !== undefined && stageId !== null ? ` on Stage ${stageId}` : '';
    this._completeStats.textContent = finalStage
      ? `💧 ${collected}/${total} dew collected along the long way home`
      : `💧 ${collected}/${total} dew collected${stageText}`;

    this._completeOverlay.classList.remove('hidden');
  }

  showLevelSelect(save) {
    const data = save || this._lastSave || {};
    this._lastSave = data;

    const unlockedRaw = typeof data.unlockedStage === 'number' ? data.unlockedStage : 1;
    const unlockedStage = Math.max(1, unlockedRaw);
    const completedSet = new Set(
      (Array.isArray(data.completed) ? data.completed : []).map((id) => Number(id))
    );

    this._levelScroll.textContent = '';

    for (let regionIndex = 0; regionIndex < REGIONS_NAME.length; regionIndex += 1) {
      const regionName = REGIONS_NAME[regionIndex];
      const firstStageId = regionIndex * 10 + 1;
      const lastStageId = firstStageId + 9;

      const section = createElement('section', 'level-region');
      const head = createElement('div', 'level-region-head');
      const name = createElement('h3', 'level-region-name', regionName);
      const range = createElement('span', 'level-region-range', `Stages ${firstStageId}–${lastStageId}`);
      head.appendChild(name);
      head.appendChild(range);
      section.appendChild(head);

      const grid = createElement('div', 'level-grid');

      for (let stageId = firstStageId; stageId <= lastStageId; stageId += 1) {
        const isCompleted = completedSet.has(stageId);
        const isUnlocked = stageId <= unlockedStage;
        const stateClass = isCompleted ? 'completed' : isUnlocked ? 'unlocked' : 'locked';
        const stateLabel = isCompleted ? 'completed' : isUnlocked ? 'unlocked' : 'locked';

        const button = createButton(
          `level-btn ${stateClass}`,
          '',
          `Stage ${stageId}, ${regionName}, ${stateLabel}`
        );
        button.dataset.stageId = String(stageId);
        if (!isUnlocked) button.disabled = true;

        const number = createElement('span', 'level-btn-number', String(stageId));
        button.appendChild(number);

        if (isCompleted) {
          button.appendChild(createElement('span', 'level-btn-check', '✓'));
          const dewCount = dewCountForStage(data, stageId);
          if (dewCount !== null) {
            button.appendChild(createElement('span', 'level-dew', `💧${dewCount}`));
          }
        } else if (!isUnlocked) {
          button.appendChild(createElement('span', 'level-btn-lock', '🔒'));
        }

        if (isUnlocked) {
          const selectedStageId = stageId;
          button.addEventListener('click', () => {
            this.hideLevelSelect();
            if (typeof this.callbacks.onSelectStage === 'function') {
              this.callbacks.onSelectStage(selectedStageId);
            }
          });
        }

        grid.appendChild(button);
      }

      section.appendChild(grid);
      this._levelScroll.appendChild(section);
    }

    this._levelScroll.scrollTop = 0;
    this._levelOverlay.classList.remove('hidden');
  }

  hideLevelSelect() {
    this._levelOverlay.classList.add('hidden');
  }

  showMemories(entries) {
    const list = Array.isArray(entries) ? entries : [];
    this._memoriesList.textContent = '';

    if (list.length === 0) {
      this._memoriesList.appendChild(
        createElement('p', 'memories-empty', 'No forest memories yet.')
      );
    }

    list.forEach((entry, index) => {
      const data = entry && typeof entry === 'object' ? entry : {};
      const unlocked = Boolean(data.unlocked);
      const card = createElement('article', unlocked ? 'memory-card' : 'memory-card locked');
      if (data.id !== undefined && data.id !== null) {
        card.dataset.memoryId = String(data.id);
      }

      const head = createElement('div', 'memory-card-head');
      if (unlocked) {
        const icon = createElement(
          'span',
          'memory-card-icon',
          MEMORY_ICONS[index % MEMORY_ICONS.length]
        );
        icon.setAttribute('aria-hidden', 'true');
        head.appendChild(icon);
        head.appendChild(
          createElement(
            'h3',
            'memory-card-title',
            data.title ? String(data.title) : 'Untitled'
          )
        );
        card.appendChild(head);
        card.appendChild(
          createElement('p', 'memory-card-text', data.text ? String(data.text) : '')
        );
      } else {
        head.appendChild(createElement('h3', 'memory-card-title', '???'));
        card.appendChild(head);
        if (data.hint) {
          card.appendChild(createElement('p', 'memory-card-hint', String(data.hint)));
        }
      }

      this._memoriesList.appendChild(card);
    });

    this._memoriesScroll.scrollTop = 0;
    this._memoriesOverlay.classList.remove('hidden');
    if (this._memoriesBackButton) this._memoriesBackButton.focus();
  }

  hideMemories() {
    this._memoriesOverlay.classList.add('hidden');
  }

  setMuted(muted) {
    this._muted = Boolean(muted);
    const soundText = this._muted ? 'Sound: Off' : 'Sound: On';
    this._titleSoundButton.textContent = soundText;
    this._titleSoundButton.setAttribute('aria-pressed', String(this._muted));
    this._pauseSoundButton.textContent = soundText;
    this._pauseSoundButton.setAttribute('aria-pressed', String(this._muted));
    this._hudMuteButton.textContent = this._muted ? '🔇' : '🔊';
    this._hudMuteButton.setAttribute('aria-label', this._muted ? 'Unmute sound' : 'Mute sound');
    this._hudMuteButton.setAttribute('aria-pressed', String(this._muted));
  }

  setReducedMotion(reducedMotion) {
    this._reducedMotion = Boolean(reducedMotion);
    const motionText = this._reducedMotion ? 'Reduced motion: On' : 'Reduced motion: Off';
    this._titleReducedMotionButton.textContent = motionText;
    this._titleReducedMotionButton.setAttribute('aria-pressed', String(this._reducedMotion));
    this._pauseReducedMotionButton.textContent = motionText;
    this._pauseReducedMotionButton.setAttribute('aria-pressed', String(this._reducedMotion));
  }

  promptInteraction(text) {
    if (text === undefined || text === null || String(text) === '') {
      this._interactionPrompt.classList.add('hidden');
      this._interactionPrompt.textContent = '';
      return;
    }
    const value = String(text);
    this._interactionPrompt.textContent = /^\[E\]/i.test(value) ? value : `[E] ${value}`;
    this._interactionPrompt.classList.remove('hidden');
  }
}
