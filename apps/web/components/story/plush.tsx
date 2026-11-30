"use client";
// Nani as the plush from public/pitch.html: a soft round bear-grandma with round glasses. Never a person.
export function Plush({ size = 160, className = "" }: { size?: number; className?: string }) {
  return (
    <svg className={`sty-plush ${className}`} width={size} height={(size * 240) / 200} viewBox="0 0 200 240" role="img" aria-label="Nani, the plush grandma">
      <ellipse className="pS" cx="72" cy="225" rx="23" ry="12" />
      <ellipse className="pS" cx="128" cy="225" rx="23" ry="12" />
      <ellipse className="pS" cx="100" cy="174" rx="64" ry="55" />
      <ellipse className="pT" cx="100" cy="184" rx="34" ry="30" />
      <ellipse className="pS" cx="41" cy="168" rx="15" ry="25" transform="rotate(28 41 168)" />
      <ellipse className="pS" cx="159" cy="168" rx="15" ry="25" transform="rotate(-28 159 168)" />
      <circle className="pS" cx="100" cy="28" r="15" />
      <circle className="pS" cx="55" cy="46" r="22" />
      <circle className="pT" cx="55" cy="46" r="11" />
      <circle className="pS" cx="145" cy="46" r="22" />
      <circle className="pT" cx="145" cy="46" r="11" />
      <circle className="pS" cx="100" cy="90" r="58" />
      <circle className="pC" cx="70" cy="106" r="9" />
      <circle className="pC" cx="130" cy="106" r="9" />
      <circle className="pE" cx="80" cy="86" r="4.5" />
      <circle className="pE" cx="120" cy="86" r="4.5" />
      <circle className="pG" cx="80" cy="86" r="12.5" />
      <circle className="pG" cx="120" cy="86" r="12.5" />
      <path className="pG" d="M92.5 86h15" />
      <ellipse className="pE" cx="100" cy="102" rx="6" ry="4.5" />
      <path className="pM" d="M91 112q9 8 18 0" />
    </svg>
  );
}
