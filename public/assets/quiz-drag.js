const HOLD_MS = 320;
const PICKUP_DISTANCE = 9;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const containsPoint = (bounds, x, y) => x >= bounds.left && x <= bounds.right && y >= bounds.top && y <= bounds.bottom;

export function enableQuizDrag(root, layer, onDrop) {
  const target = layer.querySelector('#quiz-drop-target');
  const dropLabel = target.querySelector('.quiz-drop-label');
  const tray = layer.querySelector('#quiz-folder-drop');
  const trayGrid = tray.querySelector('.folder-drop-grid');
  let gesture;
  let suppressClick = false;

  function folderTargets(card) {
    const strip = root.querySelector('#folder-strip');
    if (!strip || strip.hidden) return [];
    const targets = [];
    for (const tile of strip.querySelectorAll('[data-folder-target]')) {
      const id = tile.dataset.folderTarget;
      if (!id) continue;
      const element = document.createElement('div');
      const disabled = id === card.dataset.currentFolder;
      element.className = 'folder-target-preview' + (disabled ? ' is-current' : '');
      element.append(...Array.from(tile.children, child => child.cloneNode(true)));
      trayGrid.append(element);
      targets.push({ kind: 'folder', id, element, disabled });
    }
    tray.hidden = !targets.length;
    trayGrid.scrollTop = 0;
    return targets;
  }

  function positionPreview(current) {
    const { x, y, preview, offsetX, offsetY, width, height } = current;
    const inTray = !tray.hidden && containsPoint(tray.getBoundingClientRect(), x, y);
    const folder = inTray && containsPoint(trayGrid.getBoundingClientRect(), x, y)
      ? current.folders.find(item => containsPoint(item.element.getBoundingClientRect(), x, y))
      : null;
    const destination = folder ? (folder.disabled ? null : folder)
      : !inTray && containsPoint(current.trash.bounds, x, y) ? current.trash : null;
    const left = Math.max(8, Math.min(x - offsetX, window.innerWidth - width - 8));
    const top = Math.max(8, Math.min(y - offsetY, window.innerHeight - height - 8));
    preview.style.transform = `translate3d(${left}px,${top}px,0)`;
    if (destination !== current.destination) {
      current.destination?.element.classList.remove('is-over');
      destination?.element.classList.add('is-over');
      preview.classList.toggle('is-over', Boolean(destination));
      current.destination = destination;
    }
    return destination;
  }

  function queuePosition(current) {
    if (current.frame) return;
    current.frame = requestAnimationFrame(() => {
      current.frame = 0;
      if (current !== gesture) return;
      positionPreview(current);
      if (tray.hidden || trayGrid.scrollHeight <= trayGrid.clientHeight) return;
      const rect = trayGrid.getBoundingClientRect();
      if (!containsPoint(rect, current.x, current.y)) return;
      const shift = current.y < rect.top + 22 ? -7 : current.y > rect.bottom - 22 ? 7 : 0;
      const previous = trayGrid.scrollTop;
      trayGrid.scrollTop += shift;
      if (previous !== trayGrid.scrollTop) queuePosition(current);
    });
  }

  function pickUp() {
    const current = gesture;
    if (!current || current.preview || !current.card.isConnected) return;
    clearTimeout(current.timer);
    const bounds = current.card.getBoundingClientRect();
    const preview = document.createElement('div');
    preview.className = 'quiz-drag-preview';
    preview.style.width = bounds.width + 'px';
    preview.append(current.card.cloneNode(true));
    layer.append(preview);
    current.preview = preview;
    current.offsetX = current.startX - bounds.left;
    current.offsetY = current.startY - bounds.top;
    current.width = bounds.width;
    current.height = bounds.height;
    current.trash = { kind: 'trash', element: target, bounds: target.getBoundingClientRect() };
    current.folders = folderTargets(current.card);
    current.card.classList.add('is-drag-source');
    document.body.classList.add('is-dragging');
    layer.classList.add('is-active');
    positionPreview(current);
  }

  function finish(drop = null) {
    const current = gesture;
    if (!current) return;
    gesture = undefined;
    clearTimeout(current.timer);
    cancelAnimationFrame(current.frame);
    if (!current.preview) return;

    const { preview, card } = current;
    const dropped = drop && onDrop(card.dataset.quizCard, drop);
    const bounds = dropped ? (drop.kind === 'trash' ? dropLabel : drop.element).getBoundingClientRect() : card.getBoundingClientRect();
    tray.hidden = true;
    trayGrid.replaceChildren();
    document.body.classList.remove('is-dragging');
    const destination = dropped
      ? `translate3d(${(bounds.left + bounds.right - preview.offsetWidth) / 2}px,${(bounds.top + bounds.bottom - preview.offsetHeight) / 2}px,0) scale(.28)`
      : `translate3d(${bounds.left}px,${bounds.top}px,0)`;

    suppressClick = true;
    layer.classList.remove('is-active');
    target.classList.remove('is-over');
    card.classList.remove('is-drag-source');
    if (reducedMotion.matches) {
      preview.remove();
      return;
    }
    const animation = preview.animate(
      [{ transform: preview.style.transform, opacity: 1 }, { transform: destination, opacity: 0 }],
      { duration: dropped ? 210 : 170, easing: 'cubic-bezier(.2,.7,.25,1)', fill: 'forwards' }
    );
    animation.finished.then(() => preview.remove(), () => preview.remove());
  }

  root.addEventListener('pointerdown', event => {
    if (!event.isPrimary) {
      finish();
      return;
    }
    const card = event.target.closest('[data-quiz-card]');
    if (!card || event.button !== 0 || gesture) return;
    suppressClick = false;
    gesture = {
      card, id: event.pointerId, type: event.pointerType,
      startX: event.clientX, startY: event.clientY, x: event.clientX, y: event.clientY,
      timer: setTimeout(pickUp, HOLD_MS)
    };
  });

  document.addEventListener('pointermove', event => {
    const current = gesture;
    if (!current || current.id !== event.pointerId) return;
    current.x = event.clientX;
    current.y = event.clientY;
    if (!current.preview && Math.hypot(current.x - current.startX, current.y - current.startY) >= PICKUP_DISTANCE) {
      if (current.type === 'touch') {
        finish();
        return;
      }
      pickUp();
    }
    if (current.preview) queuePosition(current);
  });

  // A swipe can scroll normally until the long press has picked up the card.
  root.addEventListener('touchmove', event => {
    if (gesture?.preview && event.cancelable) event.preventDefault();
  }, { passive: false });

  document.addEventListener('pointerup', event => {
    const current = gesture;
    if (!current || current.id !== event.pointerId) return;
    if (!current.preview) {
      finish();
      return;
    }
    current.x = event.clientX;
    current.y = event.clientY;
    finish(positionPreview(current));
  });

  document.addEventListener('pointercancel', event => {
    if (gesture?.id === event.pointerId) finish();
  });

  root.addEventListener('contextmenu', event => {
    if (gesture?.preview || (event.pointerType === 'touch' && event.target.closest('[data-quiz-card]'))) {
      event.preventDefault();
    }
  });

  document.addEventListener('click', event => {
    if (event.detail && suppressClick) {
      suppressClick = false;
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  }, { capture: true });

  document.addEventListener('pointerdown', () => {
    if (!gesture) suppressClick = false;
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && gesture) finish();
  });
  window.addEventListener('blur', () => finish());
  window.addEventListener('resize', () => finish());

  return () => finish();
}
