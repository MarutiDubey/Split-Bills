const express = require('express');
const pool = require('../db');
const authMiddleware = require('../middleware/auth');
const { calculateBalances, calculateSuggestions } = require('../utils/split');

const router = express.Router();

router.use(authMiddleware);

async function getGroupAndMembership(groupId, userId) {
  const groupResult = await pool.query(
    'SELECT id, name, created_by, created_at FROM groups WHERE id = $1',
    [groupId]
  );
  if (groupResult.rows.length === 0) {
    return { status: 404, error: 'Group not found' };
  }

  const memberResult = await pool.query(
    'SELECT 1 FROM group_members WHERE group_id = $1 AND user_id = $2',
    [groupId, userId]
  );
  if (memberResult.rows.length === 0) {
    return { status: 403, error: 'You are not a member of this group' };
  }

  return { group: groupResult.rows[0] };
}

router.post('/', async (req, res) => {
  const { name, memberIds } = req.body;

  if (typeof name !== 'string' || name.trim().length === 0) {
    return res.status(400).json({ error: 'Group name is required' });
  }

  if (memberIds !== undefined && !Array.isArray(memberIds)) {
    return res.status(400).json({ error: 'memberIds must be an array' });
  }

  const parsedMemberIds = (memberIds || []).map((id) => Number(id));
  if (parsedMemberIds.some((id) => !Number.isInteger(id) || id <= 0)) {
    return res.status(400).json({ error: 'All memberIds must be valid user IDs' });
  }

  const uniqueMemberIds = Array.from(new Set([req.user.id, ...parsedMemberIds]));
  if (uniqueMemberIds.length < 2) {
    return res.status(400).json({ error: 'A group must have at least 2 members' });
  }

  const client = await pool.connect();
  try {
    const usersCheck = await client.query(
      'SELECT id, name, email FROM users WHERE id = ANY($1::int[]) ORDER BY id ASC',
      [uniqueMemberIds]
    );

    if (usersCheck.rows.length !== uniqueMemberIds.length) {
      return res.status(400).json({ error: 'One or more selected users do not exist' });
    }

    await client.query('BEGIN');

    const groupInsert = await client.query(
      'INSERT INTO groups (name, created_by) VALUES ($1, $2) RETURNING id, name, created_by, created_at',
      [name.trim(), req.user.id]
    );
    const group = groupInsert.rows[0];

    for (const memberId of uniqueMemberIds) {
      await client.query(
        'INSERT INTO group_members (group_id, user_id) VALUES ($1, $2)',
        [group.id, memberId]
      );
    }

    await client.query('COMMIT');

    res.status(201).json({
      group: {
        id: group.id,
        name: group.name,
        createdBy: group.created_by,
        createdAt: group.created_at,
        members: usersCheck.rows,
      },
    });
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(500).json({ error: 'Failed to create group' });
  } finally {
    client.release();
  }
});

router.get('/', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT g.id, g.name, g.created_by, g.created_at,
              COUNT(gm2.user_id)::int AS member_count
       FROM groups g
       INNER JOIN group_members gm ON gm.group_id = g.id AND gm.user_id = $1
       INNER JOIN group_members gm2 ON gm2.group_id = g.id
       GROUP BY g.id
       ORDER BY g.created_at DESC, g.id DESC`,
      [req.user.id]
    );

    res.json({
      groups: result.rows.map((g) => ({
        id: g.id,
        name: g.name,
        createdBy: g.created_by,
        createdAt: g.created_at,
        memberCount: g.member_count,
      })),
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch groups' });
  }
});

router.get('/:id', async (req, res) => {
  const groupId = Number(req.params.id);
  if (!Number.isInteger(groupId) || groupId <= 0) {
    return res.status(400).json({ error: 'Invalid group ID' });
  }

  try {
    const check = await getGroupAndMembership(groupId, req.user.id);
    if (check.error) {
      return res.status(check.status).json({ error: check.error });
    }

    const membersResult = await pool.query(
      `SELECT u.id, u.name, u.email
       FROM users u
       INNER JOIN group_members gm ON gm.user_id = u.id
       WHERE gm.group_id = $1
       ORDER BY u.id ASC`,
      [groupId]
    );

    const expensesResult = await pool.query(
      `SELECT e.id, e.description, e.amount_paise, e.paid_by, e.created_at,
              u.name AS paid_by_name
       FROM expenses e
       INNER JOIN users u ON u.id = e.paid_by
       WHERE e.group_id = $1
       ORDER BY e.created_at DESC, e.id DESC`,
      [groupId]
    );

    const settlementsResult = await pool.query(
      `SELECT s.id, s.from_user_id, s.to_user_id, s.amount_paise, s.created_at,
              u1.name AS from_name, u2.name AS to_name
       FROM settlements s
       INNER JOIN users u1 ON u1.id = s.from_user_id
       INNER JOIN users u2 ON u2.id = s.to_user_id
       WHERE s.group_id = $1
       ORDER BY s.created_at DESC, s.id DESC`,
      [groupId]
    );

    const members = membersResult.rows;
    const balances = calculateBalances(members, expensesResult.rows, settlementsResult.rows);
    const suggestions = calculateSuggestions(balances);

    res.json({
      group: {
        id: check.group.id,
        name: check.group.name,
        createdBy: check.group.created_by,
        createdAt: check.group.created_at,
      },
      members,
      expenses: expensesResult.rows.map((e) => ({
        id: e.id,
        description: e.description,
        amount: e.amount_paise,
        paidBy: e.paid_by,
        paidByName: e.paid_by_name,
        createdAt: e.created_at,
      })),
      settlements: settlementsResult.rows.map((s) => ({
        id: s.id,
        fromUserId: s.from_user_id,
        fromName: s.from_name,
        toUserId: s.to_user_id,
        toName: s.to_name,
        amount: s.amount_paise,
        createdAt: s.created_at,
      })),
      balances,
      suggestions,
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch group details' });
  }
});

router.post('/:id/expenses', async (req, res) => {
  const groupId = Number(req.params.id);
  if (!Number.isInteger(groupId) || groupId <= 0) {
    return res.status(400).json({ error: 'Invalid group ID' });
  }

  const { description, amount, paidBy } = req.body;

  if (typeof description !== 'string' || description.trim().length === 0) {
    return res.status(400).json({ error: 'Expense description is required' });
  }

  const parsedAmount = Number(amount);
  if (!Number.isInteger(parsedAmount) || parsedAmount < 100 || parsedAmount > 10000000) {
    return res.status(400).json({
      error: 'Amount must be an integer in paise between 100 (Rs 1) and 10000000 (Rs 1,00,000)',
    });
  }

  const parsedPaidBy = Number(paidBy);
  if (!Number.isInteger(parsedPaidBy) || parsedPaidBy <= 0) {
    return res.status(400).json({ error: 'paidBy must be a valid user ID' });
  }

  try {
    const check = await getGroupAndMembership(groupId, req.user.id);
    if (check.error) {
      return res.status(check.status).json({ error: check.error });
    }

    const payerCheck = await pool.query(
      'SELECT 1 FROM group_members WHERE group_id = $1 AND user_id = $2',
      [groupId, parsedPaidBy]
    );
    if (payerCheck.rows.length === 0) {
      return res.status(400).json({ error: 'paidBy must be a member of the group' });
    }

    const insertResult = await pool.query(
      `INSERT INTO expenses (group_id, description, amount_paise, paid_by)
       VALUES ($1, $2, $3, $4)
       RETURNING id, group_id, description, amount_paise, paid_by, created_at`,
      [groupId, description.trim(), parsedAmount, parsedPaidBy]
    );

    const created = insertResult.rows[0];
    res.status(201).json({
      expense: {
        id: created.id,
        groupId: created.group_id,
        description: created.description,
        amount: created.amount_paise,
        paidBy: created.paid_by,
        createdAt: created.created_at,
      },
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to add expense' });
  }
});

router.post('/:id/settlements', async (req, res) => {
  const groupId = Number(req.params.id);
  if (!Number.isInteger(groupId) || groupId <= 0) {
    return res.status(400).json({ error: 'Invalid group ID' });
  }

  const { fromUserId, toUserId, amount } = req.body;
  const parsedFrom = Number(fromUserId);
  const parsedTo = Number(toUserId);
  const parsedAmount = Number(amount);

  if (!Number.isInteger(parsedFrom) || parsedFrom <= 0 || !Number.isInteger(parsedTo) || parsedTo <= 0) {
    return res.status(400).json({ error: 'fromUserId and toUserId must be valid user IDs' });
  }

  if (parsedFrom === parsedTo) {
    return res.status(400).json({ error: 'Cannot record a settlement to the same user' });
  }

  if (!Number.isInteger(parsedAmount) || parsedAmount <= 0 || parsedAmount > 10000000) {
    return res.status(400).json({ error: 'Settlement amount must be a positive integer in paise' });
  }

  try {
    const check = await getGroupAndMembership(groupId, req.user.id);
    if (check.error) {
      return res.status(check.status).json({ error: check.error });
    }

    const memberCheck = await pool.query(
      'SELECT user_id FROM group_members WHERE group_id = $1 AND user_id = ANY($2::int[])',
      [groupId, [parsedFrom, parsedTo]]
    );
    if (memberCheck.rows.length !== 2) {
      return res.status(400).json({ error: 'Both users must be members of the group' });
    }

    const insertResult = await pool.query(
      `INSERT INTO settlements (group_id, from_user_id, to_user_id, amount_paise)
       VALUES ($1, $2, $3, $4)
       RETURNING id, group_id, from_user_id, to_user_id, amount_paise, created_at`,
      [groupId, parsedFrom, parsedTo, parsedAmount]
    );

    const created = insertResult.rows[0];
    res.status(201).json({
      settlement: {
        id: created.id,
        groupId: created.group_id,
        fromUserId: created.from_user_id,
        toUserId: created.to_user_id,
        amount: created.amount_paise,
        createdAt: created.created_at,
      },
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to record settlement' });
  }
});

module.exports = router;
