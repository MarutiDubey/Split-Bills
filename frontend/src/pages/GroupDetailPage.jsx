import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { apiRequest } from '../api';
import { formatPaise, rupeesToPaise } from '../utils/format';

export default function GroupDetailPage({ user }) {
  const { id } = useParams();
  const [groupData, setGroupData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [description, setDescription] = useState('');
  const [amountRupees, setAmountRupees] = useState('');
  const [paidBy, setPaidBy] = useState(String(user.id));
  const [addingExpense, setAddingExpense] = useState(false);
  const [expenseError, setExpenseError] = useState('');
  const [expenseSuccess, setExpenseSuccess] = useState('');

  const [fromUserId, setFromUserId] = useState('');
  const [toUserId, setToUserId] = useState('');
  const [settleRupees, setSettleRupees] = useState('');
  const [settling, setSettling] = useState(false);
  const [settleError, setSettleError] = useState('');
  const [settleSuccess, setSettleSuccess] = useState('');

  const fetchGroup = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await apiRequest(`/groups/${id}`);
      setGroupData(data);
      if (data.members.length >= 2) {
        setFromUserId((prev) => prev || String(data.members[0].id));
        setToUserId((prev) => prev || String(data.members[1].id));
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchGroup();
  }, [fetchGroup]);

  async function handleAddExpense(e) {
    e.preventDefault();
    setExpenseError('');
    setExpenseSuccess('');

    if (!description.trim()) {
      setExpenseError('Please enter a description.');
      return;
    }

    const amountPaise = rupeesToPaise(amountRupees);
    if (amountPaise === null || amountPaise < 100 || amountPaise > 10000000) {
      setExpenseError('Amount must be between ₹1 and ₹1,00,000 (max 2 decimal places).');
      return;
    }

    setAddingExpense(true);
    try {
      await apiRequest(`/groups/${id}/expenses`, {
        method: 'POST',
        body: JSON.stringify({
          description: description.trim(),
          amount: amountPaise,
          paidBy: Number(paidBy),
        }),
      });
      setDescription('');
      setAmountRupees('');
      setExpenseSuccess('Expense added and balances updated!');
      await fetchGroup();
    } catch (err) {
      setExpenseError(err.message);
    } finally {
      setAddingExpense(false);
    }
  }

  async function handleSettleUp(e) {
    e.preventDefault();
    setSettleError('');
    setSettleSuccess('');

    if (!fromUserId || !toUserId || fromUserId === toUserId) {
      setSettleError('Select two different members to settle up.');
      return;
    }

    const amountPaise = rupeesToPaise(settleRupees);
    if (amountPaise === null || amountPaise <= 0 || amountPaise > 10000000) {
      setSettleError('Enter a valid settlement amount greater than ₹0.');
      return;
    }

    setSettling(true);
    try {
      await apiRequest(`/groups/${id}/settlements`, {
        method: 'POST',
        body: JSON.stringify({
          fromUserId: Number(fromUserId),
          toUserId: Number(toUserId),
          amount: amountPaise,
        }),
      });
      setSettleRupees('');
      setSettleSuccess('Settlement recorded!');
      await fetchGroup();
    } catch (err) {
      setSettleError(err.message);
    } finally {
      setSettling(false);
    }
  }

  function applySuggestion(suggestion) {
    setFromUserId(String(suggestion.fromUserId));
    setToUserId(String(suggestion.toUserId));
    setSettleRupees((suggestion.amount / 100).toFixed(2));
    setSettleError('');
    setSettleSuccess('');
  }

  if (loading && !groupData) {
    return (
      <div className="card">
        <p className="muted">Loading group...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="card">
        <div className="alert alert-error">{error}</div>
        <Link to="/groups" className="btn btn-secondary">
          &larr; Back to Groups
        </Link>
      </div>
    );
  }

  if (!groupData) return null;

  return (
    <div className="detail-stack">
      <div className="detail-header">
        <Link to="/groups" className="back-link">
          &larr; Back to Groups
        </Link>
        <h1 className="page-title">{groupData.group.name}</h1>
        <p className="muted">
          Members: {groupData.members.map((m) => m.name).join(', ')}
        </p>
      </div>

      <div className="page-grid">
        <section className="card">
          <h2 className="section-title">Member Balances</h2>
          <div className="balance-list">
            {groupData.balances.map((b) => {
              const statusClass =
                b.balance > 0 ? 'positive' : b.balance < 0 ? 'negative' : 'neutral';
              const statusText =
                b.balance > 0
                  ? `gets back ${formatPaise(b.balance)}`
                  : b.balance < 0
                    ? `owes ${formatPaise(Math.abs(b.balance))}`
                    : 'settled up';

              return (
                <div key={b.userId} className="balance-item">
                  <span>{b.name}</span>
                  <span className={`badge badge-${statusClass}`}>{statusText}</span>
                </div>
              );
            })}
          </div>

          <h3 className="subsection-title">Who Pays Whom</h3>
          {groupData.suggestions.length === 0 ? (
            <p className="muted">Everyone is settled up!</p>
          ) : (
            <div className="suggestion-list">
              {groupData.suggestions.map((s, idx) => (
                <div key={idx} className="suggestion-item">
                  <span>
                    <strong>{s.fromName}</strong> pays <strong>{s.toName}</strong>{' '}
                    {formatPaise(s.amount)}
                  </span>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => applySuggestion(s)}
                  >
                    Fill Settle Up
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="card">
          <h2 className="section-title">Add Expense</h2>

          {expenseError && <div className="alert alert-error">{expenseError}</div>}
          {expenseSuccess && <div className="alert alert-success">{expenseSuccess}</div>}

          <form onSubmit={handleAddExpense} className="form-stack">
            <label className="field">
              <span>Description</span>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="e.g. Dinner"
                disabled={addingExpense}
              />
            </label>

            <label className="field">
              <span>Amount (in ₹)</span>
              <input
                type="number"
                step="0.01"
                min="1"
                max="100000"
                value={amountRupees}
                onChange={(e) => setAmountRupees(e.target.value)}
                placeholder="e.g. 900"
                disabled={addingExpense}
              />
            </label>

            <label className="field">
              <span>Paid By</span>
              <select
                value={paidBy}
                onChange={(e) => setPaidBy(e.target.value)}
                disabled={addingExpense}
              >
                {groupData.members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </label>

            <button type="submit" className="btn btn-primary" disabled={addingExpense}>
              {addingExpense ? 'Adding...' : 'Add Expense'}
            </button>
          </form>
        </section>
      </div>

      <div className="page-grid">
        <section className="card">
          <h2 className="section-title">Expenses (Newest First)</h2>
          {groupData.expenses.length === 0 ? (
            <p className="muted">No expenses added yet.</p>
          ) : (
            <div className="expense-list">
              {groupData.expenses.map((exp) => (
                <div key={exp.id} className="expense-item">
                  <div>
                    <div className="expense-desc">{exp.description}</div>
                    <div className="expense-meta">
                      Paid by {exp.paidByName} &middot;{' '}
                      {new Date(exp.createdAt).toLocaleDateString('en-IN')}
                    </div>
                  </div>
                  <div className="expense-amount">{formatPaise(exp.amount)}</div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="card">
          <h2 className="section-title">Settle Up</h2>

          {settleError && <div className="alert alert-error">{settleError}</div>}
          {settleSuccess && <div className="alert alert-success">{settleSuccess}</div>}

          <form onSubmit={handleSettleUp} className="form-stack">
            <label className="field">
              <span>From (Payer)</span>
              <select
                value={fromUserId}
                onChange={(e) => setFromUserId(e.target.value)}
                disabled={settling}
              >
                {groupData.members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="field">
              <span>To (Receiver)</span>
              <select
                value={toUserId}
                onChange={(e) => setToUserId(e.target.value)}
                disabled={settling}
              >
                {groupData.members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="field">
              <span>Amount (in ₹)</span>
              <input
                type="number"
                step="0.01"
                min="0.01"
                max="100000"
                value={settleRupees}
                onChange={(e) => setSettleRupees(e.target.value)}
                placeholder="e.g. 300"
                disabled={settling}
              />
            </label>

            <button type="submit" className="btn btn-primary" disabled={settling}>
              {settling ? 'Recording...' : 'Record Payment'}
            </button>
          </form>

          {groupData.settlements.length > 0 && (
            <div className="settlement-history">
              <h3 className="subsection-title">Recent Settlements</h3>
              <div className="expense-list">
                {groupData.settlements.map((s) => (
                  <div key={s.id} className="expense-item">
                    <div className="expense-meta">
                      <strong>{s.fromName}</strong> paid <strong>{s.toName}</strong>
                    </div>
                    <div className="expense-amount">{formatPaise(s.amount)}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
