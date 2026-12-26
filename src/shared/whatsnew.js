'use strict';
// "What's new": a card at the top of the window after an update, until it is dismissed, and one spoken hint. New users never get it.
// Next time: change `id` and the texts. The same news in more words, for the public release page: docs/releases/<version>.md
const NEWS = {
  id: '0.10', title: 'What’s new',
  items: [
    ['Nine new buddies', 'Maple, Hoot, Ember, Pebble, Dune, Squiggle, Biscuit, Cog and Moss are waiting in the gumball machine.'],
    ['Studying pays more', 'A finished focus minute earns 4 times what your buddies earn on their own, and new buddies cost less.'],
    ['A fuller Study tab', 'Your own timer length, a daily goal, a to-do list and a countdown to your exams. Every buddy reads along.'],
    ['Badges', 'Twelve milestones with a Spark reward. What you already did counts.'],
    ['Eight new costumes', 'From bunny ears to a pirate hat, in Customise.'],
    ['Quiet start', 'This window stays closed when your PC starts. Double-click your buddy to open it.'],
  ],
};
const unread = (s) => !!s && s.newsSeen !== NEWS.id;                                                          // the card
const wantsHint = (s) => unread(s) && s.newsTold !== NEWS.id && !(s.settings && s.settings.speech === false);   // the buddy mentions it once
module.exports = { NEWS, unread, wantsHint };
