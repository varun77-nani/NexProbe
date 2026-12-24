import { useState, useEffect } from 'react';
import { Plus, FolderPlus, Trash2, Pencil } from 'lucide-react';
import { api } from '../services/api.js';

function CollectionsPage() {
  const [collections, setCollections] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showNewDialog, setShowNewDialog] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDescription, setNewDescription] = useState('');

  useEffect(() => {
    loadCollections();
  }, []);

  const loadCollections = async () => {
    try {
      setLoading(true);
      const response = await api.get('/collections');
      setCollections(response.data || []);
    } catch (err) {
      console.error('Failed to load collections:', err);
      setCollections([]);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateCollection = async () => {
    if (!newName.trim()) return;

    try {
      const response = await api.post('/collections', {
        name: newName,
        description: newDescription,
      });
      setCollections([response.data, ...collections]);
      setShowNewDialog(false);
      setNewName('');
      setNewDescription('');
    } catch (err) {
      alert('Failed to create collection');
    }
  };

  const handleDeleteCollection = async (id) => {
    if (!confirm('Are you sure? This will delete all saved requests in this collection.')) return;

    try {
      await api.delete(`/collections/${id}`);
      setCollections(collections.filter(c => c._id !== id));
    } catch (err) {
      alert('Failed to delete collection');
    }
  };

  if (loading) {
    return (
      <div className="page">
        <div className="empty-state">
          <div className="loader" />
          <h3>Loading collections...</h3>
        </div>
      </div>
    );
  }

  return (
    <div className="page">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '24px' }}>
        <h1>Collections</h1>
        <button className="btn btn-primary" onClick={() => setShowNewDialog(true)}>
          <FolderPlus size={16} /> New Collection
        </button>
      </div>

      {collections.length === 0 ? (
        <div className="empty-state">
          <FolderPlus size={48} className="state-icon" />
          <h3>No collections yet</h3>
          <p>Create a collection to organize your saved requests.</p>
          <button className="btn btn-primary" onClick={() => setShowNewDialog(true)} style={{ marginTop: '16px' }}>
            Create Collection
          </button>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '16px' }}>
          {collections.map(collection => (
            <div key={collection._id} className="feature-card">
              <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: '12px' }}>
                <h3 className="feature-title" style={{ margin: 0 }}>{collection.name}</h3>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <button
                    className="btn-icon"
                    onClick={() => alert('Edit not yet implemented')}
                    title="Edit"
                  >
                    <Pencil size={16} />
                  </button>
                  <button
                    className="btn-icon"
                    onClick={() => handleDeleteCollection(collection._id)}
                    title="Delete"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
              <p className="feature-description">{collection.description || 'No description'}</p>
              <div style={{ fontSize: '12px', color: 'var(--muted)', marginTop: '12px' }}>
                Created {new Date(collection.createdAt).toLocaleDateString()}
              </div>
            </div>
          ))}
        </div>
      )}

      {showNewDialog && (
        <div className="modal-overlay">
          <div className="modal-dialog">
            <h3>New Collection</h3>
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Collection name"
              className="form-field"
              autoFocus
            />
            <textarea
              value={newDescription}
              onChange={(e) => setNewDescription(e.target.value)}
              placeholder="Description (optional)"
              className="form-field"
              rows={3}
            />
            <div className="modal-actions">
              <button className="btn btn-secondary" onClick={() => setShowNewDialog(false)}>
                Cancel
              </button>
              <button className="btn btn-primary" onClick={handleCreateCollection}>
                Create
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default CollectionsPage;
