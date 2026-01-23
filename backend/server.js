const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3001;

// Passcode for accessing the league (set via environment variable in production)
const PASSCODE = process.env.PASSCODE || 'CHANGE_ME_IN_ENV';

app.use(cors());
app.use(express.json());

// Data file paths
const DATA_DIR = path.join(__dirname, 'data');
const PLAYERS_FILE = path.join(DATA_DIR, 'players.json');
const MATCHES_FILE = path.join(DATA_DIR, 'matches.json');

// Helper functions
function readJSON(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function writeJSON(file, data) {
  fs.writeFileSync(file, JSON.stringify(data, null, 2));
}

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
app.get('/api/players', requirePasscode, (req, res) => {
  const players = readJSON(PLAYERS_FILE);
  res.json(players);
});

// Add a new player (self-registration)
app.post('/api/players', requirePasscode, (req, res) => {
  const { name, emoji } = req.body;

  if (!name || !name.trim()) {
    return res.status(400).json({ error: 'Name is required' });
  }

  const players = readJSON(PLAYERS_FILE);

  // Check for duplicate names
  if (players.some(p => p.name.toLowerCase() === name.trim().toLowerCase())) {
    return res.status(400).json({ error: 'That name is already taken' });
  }

  const newPlayer = {
    id: Date.now(),
    name: name.trim(),
    emoji: emoji || '🎾'
  };

  players.push(newPlayer);
  writeJSON(PLAYERS_FILE, players);

  res.status(201).json(newPlayer);
});

// Get all matches
app.get('/api/matches', requirePasscode, (req, res) => {
  const matches = readJSON(MATCHES_FILE);
  res.json(matches);
});

// Add a new match
app.post('/api/matches', requirePasscode, (req, res) => {
  const { player1Id, player2Id, sets, winnerId } = req.body;

  // Validate required fields
  if (!player1Id || !player2Id || !sets || !winnerId) {
    return res.status(400).json({ error: 'Missing required fields' });
  }

  // Validate sets format
  if (!Array.isArray(sets) || sets.length === 0) {
    return res.status(400).json({ error: 'Sets must be a non-empty array' });
  }

  const matches = readJSON(MATCHES_FILE);
  const newMatch = {
    id: Date.now(),
    player1Id,
    player2Id,
    sets, // Array of { player1Score, player2Score, tiebreak?: { player1Score, player2Score } }
    winnerId,
    date: new Date().toISOString()
  };

  matches.push(newMatch);
  writeJSON(MATCHES_FILE, matches);

  res.status(201).json(newMatch);
});

// Delete a match (admin function)
app.delete('/api/matches/:id', requirePasscode, (req, res) => {
  const matchId = parseInt(req.params.id);
  let matches = readJSON(MATCHES_FILE);
  const index = matches.findIndex(m => m.id === matchId);

  if (index === -1) {
    return res.status(404).json({ error: 'Match not found' });
  }

  matches.splice(index, 1);
  writeJSON(MATCHES_FILE, matches);

  res.json({ success: true });
});

// Get standings
app.get('/api/standings', requirePasscode, (req, res) => {
  const players = readJSON(PLAYERS_FILE);
  const matches = readJSON(MATCHES_FILE);

  // Sort matches by date for streak calculation
  const sortedMatches = [...matches].sort((a, b) => new Date(a.date) - new Date(b.date));

  // Calculate standings: 3 points per win, ranked by points then by matches played
  const standings = players.map(player => {
    const playerMatches = matches.filter(
      m => m.player1Id === player.id || m.player2Id === player.id
    );
    const wins = matches.filter(m => m.winnerId === player.id).length;
    const losses = playerMatches.length - wins;

    // Calculate current win streak
    let streak = 0;
    const playerMatchesSorted = sortedMatches.filter(
      m => m.player1Id === player.id || m.player2Id === player.id
    ).reverse();

    for (const match of playerMatchesSorted) {
      if (match.winnerId === player.id) {
        streak++;
      } else {
        break;
      }
    }

    // Calculate win rate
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

  // Sort by points (desc), then by matches played (desc)
  standings.sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    return b.matchesPlayed - a.matchesPlayed;
  });

  res.json(standings);
});

app.listen(PORT, () => {
  console.log(`Tennis League API running on port ${PORT}`);
  console.log(`Passcode: ${PASSCODE}`);
});
