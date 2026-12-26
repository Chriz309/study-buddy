'use strict';
// The book held during a focus block by the buddies whose art has no reading frame of its own (Blob, Boo, Pib, Captain Cram).
// One small SVG in front of the sprite; it rides on the soft body's bounds, and now and then a page turns.
(function (root) {
  const LINE = '#1d2b4a', COVER = '#e2574c', COVER2 = '#b93d3a', PAGE = '#fffdf4', PAGE2 = '#e9e3cf', STAR = '#ffd23f';
  // seen from the front: the covers towards us, the pages peeking out above. 100 x 62 units
  const soft = (paw) => `<svg viewBox="0 0 100 62" width="100%" height="100%"><g stroke="${LINE}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">
    <path d="M10 12 Q30 2 50 11 Q70 2 90 12 L90 24 L50 28 L10 24 Z" fill="${PAGE}"/><path class="leaf" d="M50 11 Q66 0 82 9 L80 24 L50 27 Z" fill="${PAGE2}" stroke-width="2.4"/>
    <path d="M4 17 L50 25 L50 59 L4 51 Z" fill="${COVER}"/><path d="M96 17 L50 25 L50 59 L96 51 Z" fill="${COVER2}"/></g>
    <path d="M27 29 l3.2 6.2 6.8 1.9 -4.9 4.7 .8 6.7 -5.9 -4 -6 2 1.8 -6.7 -4.3 -5.2 6.7 -.4 Z" fill="${STAR}"/>${paw ? `<g stroke="${LINE}" stroke-width="3" fill="${paw}"><ellipse cx="7" cy="36" rx="7.5" ry="8.5"/><ellipse cx="93" cy="36" rx="7.5" ry="8.5"/></g>` : ''}</svg>`;
  // the hero's own pixels are 1/40 of the frame: 22 x 11 of them. l outline, c/d cover, p/q pages, s star, g glove
  const PIX = ['...llllllll..llllllll...', '..lpppppppqllqpppppppl..', '.llllppppppqqppppppllll.', 'lcccclllllppplllllddddl.', 'gcccccccccllllddddddddgg', 'ggcccsccccccldddddddddgg', 'ggccsssccccclddddddddggg', '.gcccscccccclddddddddgg.', '.lccccccccccldddddddddl.', '.lllllccccccldddddlllll.', '......llllllllllll......'];
  const PC = { l: '#1a1030', c: COVER, d: COVER2, p: PAGE, q: PAGE2, s: STAR, g: '#ffd23f' };
  const pixel = () => `<svg viewBox="0 0 24 11" width="100%" height="100%" shape-rendering="crispEdges">${PIX.map((r, y) => [...r].map((c, x) => (PC[c] ? `<rect x="${x}" y="${y}" width="1" height="1" fill="${PC[c]}"/>` : '')).join('')).join('')}<rect class="leaf" x="13" y="1" width="7" height="1" fill="${PAGE2}"/></svg>`;
  // w: width, up: how far the book's lower edge is above the sprite's, both as a share of the sprite's own width / height
  const BOOKS = {
    blob: { svg: soft(), ratio: 0.62, w: 0.5, up: -0.02 }, ghost: { svg: soft('#f4f8ff'), ratio: 0.62, w: 0.6, up: 0.12 },
    cat: { svg: soft('#fffaf2'), ratio: 0.62, w: 0.66, up: 0.02, pose: 'front' }, hero: { svg: pixel(), ratio: 11 / 24, w: 0.6, up: 0.3, pose: 'idle' },
  };
  const api = { BOOKS, PIX, bookFor: (id) => (Object.hasOwn(BOOKS, id) ? BOOKS[id] : null) };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.SBBook = api;
})(typeof window !== 'undefined' ? window : this);
