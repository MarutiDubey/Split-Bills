import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiRequest } from '../api';

export default function GroupsPage({ user }) {
  const [groups, setGroups] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [name, setName] = useState('');
  const [selectedIds, setSelectedIds] = useState([]);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState('');
  const [createSuccess, setCreateSuccess] = useState('');

  async function loadData() {
    setLoading(true);
    setError('');
    try {
      const [groupsData, usersData] = await Promise.all([
        apiRequest('/groups'),
        apiRequest('/users'),
      ]);
      setGroups(groupsData.groups);
      setUsers(usersData.users);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  function toggleMember(userId) {
    if (userId === user.id) return;
    setSelectedIds((prev) =>
      prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId]
    );
  }

  async function handleCreateGroup(e) {
    e.preventDefault();
    setCreateError('');
    setCreateSuccess('');

    if (!name.trim()) {
      setCreateError('Please enter a group name.');
      return;
    }

    const memberIds = Array.from(new Set([user.id, ...selectedIds]));
    if (memberIds.length < 2) {
      setCreateError('Select at least 1 other member (minimum 2 members).');
      return;
    }

    setCreating(true);
    try {
      const data = await apiRequest('/groups', {
        method: 'POST',
        body: JSON.stringify({ name: name.trim(), memberIds }),
      });
      setName('');
      setSelectedIds([]);
      setCreateSuccess(`Group "${data.group.name}" created!`);
      const groupsData = await apiRequest('/groups');
      setGroups(groupsData.groups);
    } catch (err) {
      setCreateError(err.message);
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="page-grid">
      <section className="card">
        <h2 className="section-title">My Groups</h2>

        {loading && <p className="muted">Loading groups...</p>}
        {error && <div className="alert alert-error">{error}</div>}

        {!loading && !error && groups.length === 0 && (
          <p className="muted">You are not in any groups yet. Create one to get started!</p>
        )}

        <div className="group-list">
          {groups.map((group) => (
            <Link key={group.id} to={`/groups/${group.id}`} className="group-item">
              <div>
                <div className="group-name">{group.name}</div>
                <div className="group-meta">{group.memberCount} members</div>
              </div>
              <span className="arrow">Open &rarr;</span>
            </Link>
          ))}
        </div>
      </section>

      <section className="card">
        <h2 className="section-title">Create Group</h2>

        {createError && <div className="alert alert-error">{createError}</div>}
        {createSuccess && <div className="alert alert-success">{createSuccess}</div>}

        <form onSubmit={handleCreateGroup} className="form-stack">
          <label className="field">
            <span>Group Name</span>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Goa Trip"
              disabled={creating}
            />
          </label>

          <div className="field">
            <span>Members (creator is always included)</span>
            <div className="checkbox-list">
              {users.map((u) => {
                const isCreator = u.id === user.id;
                const checked = isCreator || selectedIds.includes(u.id);
                return (
                  <label key={u.id} className="checkbox-item">
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={isCreator || creating}
                      onChange={() => toggleMember(u.id)}
                    />
                    <span>
                      {u.name} {isCreator ? '(You)' : ''}
                    </span>
                  </label>
                );
              })}
            </div>
          </div>

          <button type="submit" className="btn btn-primary" disabled={creating}>
            {creating ? 'Creating...' : 'Create Group'}
          </button>
        </form>
      </section>
    </div>
  );
}
