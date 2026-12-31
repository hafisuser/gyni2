/** Éléments visuels communs aux pages campagnes et appels à projet. */
const INK = '#1B1A1B';
const ORANGE = '#FC640F';

/** Ligne pointillée de séparation — style de référence. */
export function DashedDivider() {
  return (
    <div className="w-full py-4">
      <svg
        xmlns="http://www.w3.org/2000/svg"
        width="100%"
        height="1"
        viewBox="0 0 1472 1"
        fill="none"
        preserveAspectRatio="none"
      >
        <path
          d="M0 0.5H1472"
          stroke={INK}
          strokeOpacity="0.2"
          strokeDasharray="4 2"
          strokeWidth="1"
        />
      </svg>
    </div>
  );
}

/** Flèche diagonale orange — style de référence. */
export function ArrowIcon({ size = 24 }: { size?: number }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
    >
      <path
        d="M17.7509 5.65869L2.89062 20.0806M17.7509 17.677C17.7509 17.677 16.9253 15.6739 16.9253 11.6678C16.9253 7.66174 17.7509 5.65869 17.7509 5.65869C17.7509 5.65869 15.687 6.45991 11.5591 6.45991C7.43126 6.45991 5.36734 5.65869 5.36734 5.65869"
        stroke={ORANGE}
        strokeWidth="2.6175"
      />
    </svg>
  );
}

