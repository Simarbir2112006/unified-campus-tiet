import { useId } from "react";
import { cn } from "@/lib/utils";

// Decorative layers from DESIGN.md section 6 (styles in src/styles/ui.css).
// Each fills its nearest positioned ancestor (give it `relative isolate`) and is
// hidden from assistive tech. Never put one behind tables, forms, the timetable
// grid or booking pickers, and use one per viewport region.

/** Grainy gradient: burgundy orb on cream with fine noise. `orbX`/`orbY` move the orb (CSS lengths or %). */
export function GrainBackground({ className, orbX, orbY }) {
  const id = useId();
  return (
    <div aria-hidden="true" className={cn("surface-grain", className)} style={{ "--orb-x": orbX, "--orb-y": orbY }}>
      {/* fractalNoise .9 / 3 octaves, desaturated, drawn once into a 200px tile and repeated. */}
      <svg focusable="false">
        <filter id={`${id}n`}>
          <feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="3" stitchTiles="stitch" />
          <feColorMatrix type="saturate" values="0" />
        </filter>
        <pattern id={`${id}p`} width="200" height="200" patternUnits="userSpaceOnUse">
          <rect width="200" height="200" filter={`url(#${id}n)`} />
        </pattern>
        <rect width="100%" height="100%" fill={`url(#${id}p)`} />
      </svg>
    </div>
  );
}

/** Fluted glass: ribbed dark burgundy. Login and register only. Set `--flute-mask`
 * (a CSS mask image) to choose where the ribs show; default: clear at left, full by 70%. */
export function FlutedGlass({ className }) {
  return <div aria-hidden="true" className={cn("surface-fluted", className)} />;
}

/** Stipple: three dot grids fading out from (`x`, `y`). For empty states, the footer and dividers. */
export function Stipple({ className, x, y }) {
  return <div aria-hidden="true" className={cn("surface-stipple", className)} style={{ "--stipple-x": x, "--stipple-y": y }} />;
}
