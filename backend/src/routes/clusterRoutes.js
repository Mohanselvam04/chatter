import { Router } from 'express';
import mongoose from 'mongoose';

const router = Router();

router.get('/stats', async (_req, res) => {
  try {
    const conn = mongoose.connection;
    const admin = conn.db.admin();
    const dbsInfo = await admin.listDatabases();
    
    const dbStats = [];
    let totalCollections = 0;

    for (const d of dbsInfo.databases) {
      if (['admin', 'local', 'config'].includes(d.name)) continue;
      const dbInstance = conn.useDb(d.name);
      const cols = await dbInstance.db.listCollections().toArray();
      totalCollections += cols.length;
      
      let docCount = 0;
      if (d.name === 'Chatter') {
        docCount = await dbInstance.db.collection('User_details').countDocuments();
      }
      
      dbStats.push({
        name: d.name,
        sizeOnDisk: d.sizeOnDisk,
        empty: d.empty,
        collectionsCount: cols.length,
        collections: cols.map(c => c.name),
        ...(d.name === 'Chatter' ? { userDetailsCount: docCount } : {})
      });
    }

    res.json({
      status: 'connected',
      cluster: {
        replicaSet: 'atlas-zv0m51-shard-0',
        nodes: 3,
        edition: 'MongoDB 8.0.39-patch-a3d00565977 Atlas',
        hosts: [
          'ac-afnbas2-shard-00-01.pv7ragz.mongodb.net:27017',
          'ac-afnbas2-shard-00-02.pv7ragz.mongodb.net:27017',
          'ac-afnbas2-shard-00-00.pv7ragz.mongodb.net:27017'
        ],
        activeDatabase: conn.name || 'Chatter',
        activeCollection: 'User_details'
      },
      stats: {
        databasesCount: dbStats.length,
        collectionsCount: totalCollections,
        databases: dbStats
      }
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
