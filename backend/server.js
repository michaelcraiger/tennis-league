const express = require('express');
const cors = require('cors');
const { createClient } = require('@supabase/supabase-js');

const app = express();
const PORT = process.env.PORT || 3001;

// Passcode for accessing the league
const PASSCODE = process.env.PASSCODE || 'CHANGE_ME_IN_ENV';

// Supabase setup
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error('Missing SUPABASE_URL or SUPABASE_KEY environment variables');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

app.use(cors());
app.use(express.json());

// Auth middleware
function requirePasscode(req, res, next) {
  const passcode = req.headers['x-passcode'];
  if (passcode !== PASSCODE) {
    return res.status(401).json({ error: 'Invalid passcode' });
  }
  next();
}

// Verify passcode endpoint
app.post('/api/auth/verify', (req, res) => {
  const { passcode } = req.body;
  if (passcode === PASSCODE) {
    res.json({ valid: true });
  } else {
    res.status(401).json({ valid: false, error: 'Invalid passcode' });
  }
});

// Get all players
app.get('/api/players', requirePasscode, async (req, res) => {
  const { data, error } = await supabase
    .from('players')
    .select('*')
    .order('id');

  if (error) return res.status(500).json({ error: error.message });
  res.json(data);
});

// Add a new player
app.post('/api/players', requirePasscode, async (req, res) => {
  const { name, emoji } = req.body;

  if (!name || !name.trim()) {
    return res.status(400).json({ error: 'Name is required' });
  }

  // Check for duplicate names
  const { data: existing } = await supabase
    .from('players')
    .select('id')
    .ilike('name', name.trim());

  if (existing && existing.length > 0) {
    return res.status(400).json({ error: 'That name is already taken' });
  }

  const { data, error } = await supabase
    .from('players')
    .insert([{ name: name.trim(), emoji: emoji || '🎾' }])
    .select()
    .single();

  if (error) return res.status(500).json({ error: error.message });
  res.status(201).json(data);
});

// Get all matches
app.get('/api/matches', requirePasscode, async (req, res) => {
  const { data, error } = await supabase
    .from('matches')
    .select('*')
    .order('date');

  if (error) return res.status(500).json({ error: error.message });
  res.json(data);
});

// Add a new match
app.post('/api/matches', requirePasscode, async (req, res) => {
  const { player1Id, player2Id, sets, winnerId } = req.body;

  if (!player1Id || !player2Id || !sets || !winnerId) {
    return res.status(400).json({ error: 'Missing required fields' });
  }

  if (!Array.isArray(sets) || sets.length === 0) {
    return res.status(400).json({ error: 'Sets must be a non-empty array' });
  }

  const { data, error } = await supabase
    .from('matches')
    .insert([{
      player1_id: player1Id,
      player2_id: player2Id,
      sets: sets,
      winner_id: winnerId,
      date: new Date().toISOString()
    }])
    .select()
    .single();

  if (error) return res.status(500).json({ error: error.message });

  // Return in the format frontend expects
  res.status(201).json({
    id: data.id,
    player1Id: data.player1_id,
    player2Id: data.player2_id,
    sets: data.sets,
    winnerId: data.winner_id,
    date: data.date
  });
});

// Delete a match
app.delete('/api/matches/:id', requirePasscode, async (req, res) => {
  const matchId = parseInt(req.params.id);

  const { error } = await supabase
    .from('matches')
    .delete()
    .eq('id', matchId);

  if (error) return res.status(500).json({ error: error.message });
  res.json({ success: true });
});

// Get standings
app.get('/api/standings', requirePasscode, async (req, res) => {
  const { data: players, error: playersError } = await supabase
    .from('players')
    .select('*');

  if (playersError) return res.status(500).json({ error: playersError.message });

  const { data: matches, error: matchesError } = await supabase
    .from('matches')
    .select('*')
    .order('date');

  if (matchesError) return res.status(500).json({ error: matchesError.message });

  // Calculate standings
  const standings = players.map(player => {
    const playerMatches = matches.filter(
      m => m.player1_id === player.id || m.player2_id === player.id
    );
    const wins = matches.filter(m => m.winner_id === player.id).length;
    const losses = playerMatches.length - wins;

    // Calculate streak
    let streak = 0;
    const playerMatchesSorted = [...playerMatches].sort((a, b) =>
      new Date(b.date) - new Date(a.date)
    );
    for (const match of playerMatchesSorted) {
      if (match.winner_id === player.id) {
        streak++;
      } else {
        break;
      }
    }

    const winRate = playerMatches.length > 0
      ? Math.round((wins / playerMatches.length) * 100)
      : 0;

    return {
      ...player,
      matchesPlayed: playerMatches.length,
      wins,
      losses,
      points: wins * 3,
      streak,
      winRate
    };
  });

  standings.sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    return b.matchesPlayed - a.matchesPlayed;
  });

  res.json(standings);
});

app.listen(PORT, () => {
  console.log(`Tennis League API running on port ${PORT}`);
});
