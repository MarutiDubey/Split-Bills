function splitAmount(amountPaise, memberIds) {
  const sortedIds = [...memberIds].sort((a, b) => a - b);
  const count = sortedIds.length;
  if (count === 0) {
    return [];
  }
  const baseShare = Math.floor(amountPaise / count);
  const remainder = amountPaise % count;

  return sortedIds.map((userId, index) => ({
    userId,
    share: index < remainder ? baseShare + 1 : baseShare,
  }));
}

function calculateBalances(members, expenses, settlements = []) {
  const balanceMap = new Map();
  members.forEach((m) => {
    balanceMap.set(m.id, 0);
  });

  const memberIds = members.map((m) => m.id);

  for (const expense of expenses) {
    const amount = Number(expense.amount_paise ?? expense.amount);
    const paidBy = Number(expense.paid_by ?? expense.paidBy);

    if (balanceMap.has(paidBy)) {
      balanceMap.set(paidBy, balanceMap.get(paidBy) + amount);
    }

    const shares = splitAmount(amount, memberIds);
    for (const { userId, share } of shares) {
      if (balanceMap.has(userId)) {
        balanceMap.set(userId, balanceMap.get(userId) - share);
      }
    }
  }

  for (const settlement of settlements) {
    const amount = Number(settlement.amount_paise ?? settlement.amount);
    const fromUserId = Number(settlement.from_user_id ?? settlement.fromUserId);
    const toUserId = Number(settlement.to_user_id ?? settlement.toUserId);

    if (balanceMap.has(fromUserId)) {
      balanceMap.set(fromUserId, balanceMap.get(fromUserId) + amount);
    }
    if (balanceMap.has(toUserId)) {
      balanceMap.set(toUserId, balanceMap.get(toUserId) - amount);
    }
  }

  return members.map((m) => ({
    userId: m.id,
    name: m.name,
    email: m.email,
    balance: balanceMap.get(m.id) || 0,
  }));
}

function calculateSuggestions(balances) {
  const creditors = balances
    .filter((b) => b.balance > 0)
    .map((b) => ({ userId: b.userId, name: b.name, amount: b.balance }))
    .sort((a, b) => b.amount - a.amount);

  const debtors = balances
    .filter((b) => b.balance < 0)
    .map((b) => ({ userId: b.userId, name: b.name, amount: -b.balance }))
    .sort((a, b) => b.amount - a.amount);

  const suggestions = [];
  let i = 0;
  let j = 0;

  while (i < debtors.length && j < creditors.length) {
    const debtor = debtors[i];
    const creditor = creditors[j];
    const payAmount = Math.min(debtor.amount, creditor.amount);

    if (payAmount > 0) {
      suggestions.push({
        fromUserId: debtor.userId,
        fromName: debtor.name,
        toUserId: creditor.userId,
        toName: creditor.name,
        amount: payAmount,
      });
    }

    debtor.amount -= payAmount;
    creditor.amount -= payAmount;

    if (debtor.amount === 0) i += 1;
    if (creditor.amount === 0) j += 1;
  }

  return suggestions;
}

module.exports = {
  splitAmount,
  calculateBalances,
  calculateSuggestions,
};
