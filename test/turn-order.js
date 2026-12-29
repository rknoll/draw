// Run from the repository root with: node test/turn-order.js
const assert = require('assert').strict;
require('@babel/register');
process.env.WORDS_FILE = 'data/words.json';
delete process.env.HISTORY_FOLDER;

const Games = require('../server/Games').default;
const protocol = require('../shared/protocol').default;

let announced;
let selecting;
const games = new Games({
  to: () => ({
    emit(event, data) {
      if (event === protocol.START || event === protocol.NEXT_ROUND) announced = data.user;
    },
  }),
});
const game = games.getOrCreateGame('room');
const join = (id) => games.join({
  id,
  emit(event) {
    if (event === protocol.SELECT_WORD) selecting = id;
  },
}, 'room', { name: id });
const skip = () => games.useWord(game.currentPlayer, '');
const checkTurn = (id) => {
  assert.equal(game.currentPlayer, id);
  assert.equal(announced, id);
  assert.equal(selecting, id);
};

try {
  for (let i = 1; i <= 8; ++i) join(String(i));
  games.start('1', { turnTimeLimitSeconds: 60 });

  // After three full rotations, #3 is drawing on turn 27.
  for (let i = 0; i < 26; ++i) skip();
  checkTurn('3');
  games.useWord('3', game.currentCandidates[0]);
  join('9');
  checkTurn('3');
  for (const player of game.players) games.guess(player.id, game.currentWord);
  checkTurn('4');

  games.leave('1'); // Removing someone earlier must not skip #5.
  skip();
  checkTurn('5');
  games.leave('5'); // The drawer leaves.
  checkTurn('6');
  games.leave('7'); // The next drawer leaves.
  skip();
  checkTurn('8');
  skip();
  checkTurn('9');
  join('10'); // A new player at the end gets a turn before wrapping.
  skip();
  checkTurn('10');
  skip();
  checkTurn('2');
} finally {
  game.reset();
  clearInterval(game.pingTimer);
}
