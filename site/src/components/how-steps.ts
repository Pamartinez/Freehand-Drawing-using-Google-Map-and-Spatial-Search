export const HOW_STEPS: { svg: string; title: string; text: string }[] = [
  {
    "svg": "<svg viewBox=\"0 0 240 140\" role=\"img\" aria-hidden=\"true\" focusable=\"false\"> <path class=\"anim-draw\" fill=\"none\" stroke=\"var(--primary)\" stroke-width=\"4\" stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"M40 100 C 50 40, 110 30, 150 55 S 205 95, 175 112\"/> </svg>",
    "title": "Draw",
    "text": "A line follows your finger or mouse. Each pointer move adds a point."
  },
  {
    "svg": "<svg viewBox=\"0 0 240 140\" role=\"img\" aria-hidden=\"true\" focusable=\"false\"> <path fill=\"none\" stroke=\"var(--primary)\" stroke-width=\"4\" stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"M40 100 C 50 40, 110 30, 150 55 S 205 95, 175 112\"/> <path class=\"anim-close\" fill=\"none\" stroke=\"var(--primary)\" stroke-width=\"3\" stroke-dasharray=\"2 8\" stroke-linecap=\"round\" d=\"M175 112 L40 100\"/> </svg>",
    "title": "Close the shape",
    "text": "When you let go, the last point joins the first and the line becomes a polygon."
  },
  {
    "svg": "<svg viewBox=\"0 0 240 140\" role=\"img\" aria-hidden=\"true\" focusable=\"false\"> <path class=\"anim-fix-a\" fill=\"none\" stroke=\"var(--dim)\" stroke-width=\"3\" stroke-linejoin=\"round\" d=\"M50 35 L190 105 L190 35 L50 105 Z\"/> <path class=\"anim-fix-b\" fill=\"var(--primary)\" fill-opacity=\".25\" stroke=\"var(--primary)\" stroke-width=\"3\" stroke-linejoin=\"round\" d=\"M50 35 L120 70 L50 105 Z M190 105 L120 70 L190 35 Z\"/> </svg>",
    "title": "Make it valid",
    "text": "A stroke that crosses itself is split into proper pieces, so the search never fails on a messy drawing."
  },
  {
    "svg": "<svg viewBox=\"0 0 240 140\" role=\"img\" aria-hidden=\"true\" focusable=\"false\"> <path fill=\"var(--primary)\" fill-opacity=\".14\" stroke=\"var(--primary)\" stroke-width=\"3\" stroke-linejoin=\"round\" d=\"M60 40 L180 30 L200 90 L110 115 L50 85 Z\"/> <circle class=\"anim-dot\" style=\"animation-delay:0ms\" cx=\"90\" cy=\"60\" r=\"5\" fill=\"var(--dim)\"/> <circle class=\"anim-dot\" style=\"animation-delay:80ms\" cx=\"130\" cy=\"55\" r=\"5\" fill=\"var(--dim)\"/> <circle class=\"anim-dot\" style=\"animation-delay:160ms\" cx=\"160\" cy=\"70\" r=\"5\" fill=\"var(--dim)\"/> <circle class=\"anim-dot\" style=\"animation-delay:240ms\" cx=\"120\" cy=\"90\" r=\"5\" fill=\"var(--dim)\"/> <circle class=\"anim-dot\" style=\"animation-delay:320ms\" cx=\"80\" cy=\"85\" r=\"5\" fill=\"var(--dim)\"/> <circle cx=\"30\" cy=\"25\" r=\"5\" fill=\"var(--dim)\"/> <circle cx=\"215\" cy=\"30\" r=\"5\" fill=\"var(--dim)\"/> <circle cx=\"215\" cy=\"122\" r=\"5\" fill=\"var(--dim)\"/> <circle cx=\"30\" cy=\"122\" r=\"5\" fill=\"var(--dim)\"/> <circle cx=\"135\" cy=\"130\" r=\"5\" fill=\"var(--dim)\"/> </svg>",
    "title": "Search inside",
    "text": "A bounding box throws out the far-away places. The rest are checked against the shape."
  }
];
