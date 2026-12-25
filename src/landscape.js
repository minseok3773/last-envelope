// Work in the visible safe rectangle, before rotation. A locked phone can
// show the same scene as an unlocked one, without waiting for a sensor event.
export function landscapeLayout(w, h, touch) {
  const turned = touch && h > w;
  const width = turned ? h : w, height = turned ? w : h;
  const scale = Math.min(width / 1600, height / 900);
  return {
    turned, width, height, scale,
    // Keep both axes uniform and extend only the 3D viewport. The painted
    // scenes and their hotspots are authored in a fixed 1600 x 900 frame.
    fieldWidth: Math.round(width / scale),
    fieldHeight: width < height ? 900 : Math.round(height / scale),
  };
}

// Invert the stage's clockwise quarter turn. Browser hit testing handles
// buttons, while the world, joystick, map and turntable need local axes.
export function localPoint(event, element, turned) {
  const rect = element.getBoundingClientRect();
  const x = event.clientX - rect.left, y = event.clientY - rect.top;
  return turned
    ? { x: y, y: rect.width - x, width: rect.height, height: rect.width }
    : { x, y, width: rect.width, height: rect.height };
}
