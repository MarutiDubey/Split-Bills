const test = require('node:test');
const assert = require('node:assert/strict');
const { splitAmount, calculateBalances, calculateSuggestions } = require('../src/utils/split');

test('splitAmount divides evenly when divisible', () => {
  const shares = splitAmount(90000, [1, 2, 3]);
  assert.deepEqual(shares, [
    { userId: 1, share: 30000 },
    { userId: 2, share: 30000 },
    { userId: 3, share: 30000 },
  ]);
  const total = shares.reduce((sum, s) => sum + s.share, 0);
  assert.equal(total, 90000);
});

test('splitAmount distributes remainder paise so total is exact', () => {
  const shares = splitAmount(10000, [3, 1, 2]);
  assert.deepEqual(shares, [
    { userId: 1, share: 3334 },
    { userId: 2, share: 3333 },
    { userId: 3, share: 3333 },
  ]);
  const total = shares.reduce((sum, s) => sum + s.share, 0);
  assert.equal(total, 10000);
});

test('calculateBalances computes net balances and applies settlements', () => {
  const members = [
    { id: 1, name: 'Amit', email: 'amit@example.com' },
    { id: 2, name: 'Riya', email: 'riya@example.com' },
    { id: 3, name: 'Kabir', email: 'kabir@example.com' },
  ];
  const expenses = [
    { amount_paise: 90000, paid_by: 1 },
  ];

  const balancesBefore = calculateBalances(members, expenses, []);
  assert.deepEqual(
    balancesBefore.map((b) => ({ userId: b.userId, balance: b.balance })),
    [
      { userId: 1, balance: 60000 },
      { userId: 2, balance: -30000 },
      { userId: 3, balance: -30000 },
    ]
  );

  const settlements = [
    { from_user_id: 2, to_user_id: 1, amount_paise: 30000 },
  ];
  const balancesAfter = calculateBalances(members, expenses, settlements);
  assert.deepEqual(
    balancesAfter.map((b) => ({ userId: b.userId, balance: b.balance })),
    [
      { userId: 1, balance: 30000 },
      { userId: 2, balance: 0 },
      { userId: 3, balance: -30000 },
    ]
  );

  const suggestions = calculateSuggestions(balancesAfter);
  assert.deepEqual(suggestions, [
    { fromUserId: 3, fromName: 'Kabir', toUserId: 1, toName: 'Amit', amount: 30000 },
  ]);
});
