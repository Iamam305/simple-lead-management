import { useEffect, useRef, useState } from "react";

export function PanelDivider() {
  const handle = useRef<HTMLDivElement>(null);
  const grabOffset = useRef(0);
  const [range, setRange] = useState({ min: 0, max: 100, value: 70, total: 100 });

  useEffect(() => {
    const layout = handle.current?.parentElement;
    const list = layout?.firstElementChild;
    if (!layout || !list) return;

    const measure = () => {
      const total = layout.clientWidth;
      if (!total) return;
      const style = getComputedStyle(layout);
      const min = parseFloat(style.getPropertyValue("--lead-list-min"));
      if (!Number.isFinite(min)) return;
      const detailMin = parseFloat(style.getPropertyValue("--lead-detail-min"));
      const gutter = parseFloat(style.getPropertyValue("--lead-divider-width"));
      setRange({ min, max: total - detailMin - gutter, total, value: Math.round(list.getBoundingClientRect().width) });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(layout);
    return () => observer.disconnect();
  }, []);

  function resize(divider: HTMLDivElement, width: number) {
    const value = Math.max(range.min, Math.min(range.max, Math.round(width)));
    divider.parentElement?.style.setProperty("--lead-list-width", `${value / range.total * 100}%`);
    setRange(range => ({ ...range, value }));
  }

  return <div
    ref={handle}
    className="panel-divider"
    role="separator"
    tabIndex={0}
    aria-orientation="vertical"
    aria-labelledby="lead-list-title"
    aria-controls="lead-list"
    aria-valuemin={range.min}
    aria-valuemax={range.max}
    aria-valuenow={range.value}
    aria-valuetext={`${range.value} pixels wide`}
    title="Resize panels with the left and right arrow keys or by dragging"
    onPointerDown={event => {
      if (!event.isPrimary || event.button !== 0) return;
      const divider = event.currentTarget;
      grabOffset.current = event.clientX - divider.getBoundingClientRect().left;
      divider.setPointerCapture(event.pointerId);
    }}
    onPointerMove={event => {
      const divider = event.currentTarget;
      if (!divider.hasPointerCapture(event.pointerId)) return;
      const left = divider.parentElement?.getBoundingClientRect().left;
      if (left !== undefined) resize(divider, event.clientX - left - grabOffset.current);
    }}
    onKeyDown={event => {
      let width: number;
      switch (event.key) {
        case "ArrowLeft": width = range.value - 32; break;
        case "ArrowRight": width = range.value + 32; break;
        case "Home": width = range.min; break;
        case "End": width = range.max; break;
        default: return;
      }
      event.preventDefault();
      resize(event.currentTarget, width);
    }}
  />;
}
