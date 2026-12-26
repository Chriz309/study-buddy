'use strict';
// "What's new": a card at the top of the window after an update, until it is dismissed, and one spoken hint. New users never get it.
// Next time: change `id` and the texts. The same news in more words, for the public release page: docs/releases/<version>.md
const NEWS = {
  id: '0.11', title: 'What’s new',
  items: [
    ['A legendary Ember', 'The dragon is redrawn, flies, breathes fire along your taskbar, sleeps on gold and has a true form.'],
    ['Bobbin the spider', 'Spins a web across a top corner of your screen. Your cursor snips the threads.'],
    ['Hoot has a branch', 'It grows out of the edge of the screen, and the owl flies up to sit on it.'],
    ['Squiggle swims', 'Real strokes with all those arms, and bubbles.'],
    ['No more walking on the spot', 'Buddies that reached the side of the screen kept walking. They turn round now.'],
    ['Moss has moved out', 'The frog is gone. If you had it, you got a free crank for the gumball machine.'],
  ],
};
const unread = (s) => !!s && s.newsSeen !== NEWS.id;                                                          // the card
const wantsHint = (s) => unread(s) && s.newsTold !== NEWS.id && !(s.settings && s.settings.speech === false);   // the buddy mentions it once
module.exports = { NEWS, unread, wantsHint };
