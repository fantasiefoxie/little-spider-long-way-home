import { CHARACTERS } from '../narrative/StoryData.js';

/**
 * Storybook dialogue panel (DOM): speaker chip + portrait glyph, text,
 * continue indicator, and clickable choice buttons. Keyboard advance is
 * routed by the Game (E / Space / Enter / number keys).
 */
export class DialogueUI {
  constructor(rootEl) {
    this.root = rootEl;
    this.onAdvance = null; // set by Game
    this.onChoice = null; // (index)

    const box = document.createElement('div');
    box.className = 'dlg-box';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-label', 'Dialogue');
    box.innerHTML = `
      <div class="dlg-head">
        <span class="dlg-portrait" aria-hidden="true">🌿</span>
        <span class="dlg-speaker">A carved sign</span>
      </div>
      <div class="dlg-text"></div>
      <div class="dlg-choices"></div>
      <div class="dlg-next">E ▸</div>
      <div class="dlg-skip hidden">Press any key to skip</div>
    `;
    box.style.display = 'none';
    rootEl.appendChild(box);
    this.box = box;
    this.portraitEl = box.querySelector('.dlg-portrait');
    this.speakerEl = box.querySelector('.dlg-speaker');
    this.textEl = box.querySelector('.dlg-text');
    this.choicesEl = box.querySelector('.dlg-choices');
    this.nextEl = box.querySelector('.dlg-next');
    this.skipEl = box.querySelector('.dlg-skip');

    box.addEventListener('click', (e) => {
      if (e.target.closest('.dlg-choice')) return; // choice handler owns those
      if (this.onAdvance) this.onAdvance();
    });
  }

  get visible() { return this.box.style.display !== 'none'; }

  showLine(speakerId, text) {
    const ch = CHARACTERS[speakerId] || CHARACTERS.sign;
    this.speakerEl.textContent = ch.name;
    this.speakerEl.style.color = ch.color;
    this.portraitEl.textContent = ch.icon;
    this.portraitEl.style.borderColor = ch.color;
    this.textEl.textContent = text;
    this.choicesEl.innerHTML = '';
    this.nextEl.style.visibility = 'visible';
    this.box.style.display = 'block';
  }

  showChoices(choices, onPick) {
    this.nextEl.style.visibility = 'hidden';
    this.choicesEl.innerHTML = '';
    choices.forEach((c, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'dlg-choice';
      b.textContent = `${i + 1}. ${c.label || c.text || c}`;
      b.setAttribute('aria-label', `Choice ${i + 1}: ${c.label || c.text || c}`);
      b.addEventListener('click', (e) => {
        e.currentTarget.blur();
        if (this.onChoice) this.onChoice(i);
        else if (onPick) onPick(i);
      });
      this.choicesEl.appendChild(b);
    });
  }

  /** Cutscene-only affordance: the Game shows it once skipping is allowed. */
  showSkipHint(show) {
    this.skipEl.classList.toggle('hidden', !show);
  }

  hide() {
    this.showSkipHint(false);
    this.box.style.display = 'none';
  }
}
