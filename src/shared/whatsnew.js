'use strict';
// "What's new": a card at the top of the window after an update, until it is dismissed, and one spoken hint. New users never get it.
// Next time: change `id` and the texts. The same news in more words, for the public release page: docs/releases/<version>.md
const NEWS = {
  id: '0.12', title: 'A new look',
  items: [
    ['Your buddy has a desk', 'This window is now one picture. Your buddy stands in it, in the colours and outfit you picked.'],
    ['The light is real', 'Morning, day, sunset and night follow the sun in Potchefstroom.'],
    ['One thing at a time', 'Your Sparks and the next friend come first. The rest is below.'],
    ['Study is one line', 'See when the block started, when it ends and how far you are. Most buddies read along.'],
  ],
};
const unread = (s) => !!s && s.newsSeen !== NEWS.id;                                                          // the card
const wantsHint = (s) => unread(s) && s.newsTold !== NEWS.id && !(s.settings && s.settings.speech === false);   // the buddy mentions it once
module.exports = { NEWS, unread, wantsHint };
