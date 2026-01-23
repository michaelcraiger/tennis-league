import { useState, useEffect } from 'react'

const API_BASE = import.meta.env.VITE_API_URL || '/api'

const EMOJI_OPTIONS = [
  '🦁', '🐯', '🐻', '🐼', '🐨', '🦊', '🐺', '🐸',
  '🐵', '🦅', '🦉', '🦈', '🐙', '🦖', '🐲', '🐥',
  '🦍', '🐘', '🦬', '🐊', '🦩', '🦜', '🐝', '🦋'
]

function App() {
  const [passcode, setPasscode] = useState(localStorage.getItem('passcode') || '')
  const [isAuthenticated, setIsAuthenticated] = useState(false)
  const [players, setPlayers] = useState([])
  const [matches, setMatches] = useState([])
  const [standings, setStandings] = useState([])
  const [view, setView] = useState('standings')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  // Match form state
  const [player1, setPlayer1] = useState('')
  const [player2, setPlayer2] = useState('')
  const [sets, setSets] = useState([{ p1: '', p2: '', tb1: '', tb2: '' }])

  // Join form state
  const [newPlayerName, setNewPlayerName] = useState('')
  const [selectedEmoji, setSelectedEmoji] = useState('🎾')

  const headers = { 'X-Passcode': passcode }

  useEffect(() => {
    if (passcode) {
      verifyPasscode(passcode)
    }
  }, [])

  async function verifyPasscode(code) {
    try {
      const res = await fetch(`${API_BASE}/auth/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode: code })
      })
      if (res.ok) {
        setIsAuthenticated(true)
        localStorage.setItem('passcode', code)
        loadData(code)
      } else {
        setError('Invalid passcode')
        setIsAuthenticated(false)
      }
    } catch (e) {
      console.error('Connection error:', e)
      setError(`Connection error: ${e.message}. API: ${API_BASE}`)
    }
  }

  async function loadData(code = passcode) {
    setLoading(true)
    try {
      const hdrs = { 'X-Passcode': code }
      const [playersRes, matchesRes, standingsRes] = await Promise.all([
        fetch(`${API_BASE}/players`, { headers: hdrs }),
        fetch(`${API_BASE}/matches`, { headers: hdrs }),
        fetch(`${API_BASE}/standings`, { headers: hdrs })
      ])
      setPlayers(await playersRes.json())
      setMatches(await matchesRes.json())
      setStandings(await standingsRes.json())
    } catch (e) {
      setError('Failed to load data')
    }
    setLoading(false)
  }

  function handleLogin(e) {
    e.preventDefault()
    setError('')
    verifyPasscode(passcode)
  }

  function logout() {
    localStorage.removeItem('passcode')
    setPasscode('')
    setIsAuthenticated(false)
  }

  function addSet() {
    if (sets.length < 5) {
      setSets([...sets, { p1: '', p2: '', tb1: '', tb2: '' }])
    }
  }

  function removeSet(idx) {
    if (sets.length > 1) {
      setSets(sets.filter((_, i) => i !== idx))
    }
  }

  function updateSet(idx, field, value) {
    const newSets = [...sets]
    newSets[idx][field] = value
    setSets(newSets)
  }

  function determineWinner() {
    let p1Sets = 0, p2Sets = 0
    for (const set of sets) {
      const s1 = parseInt(set.p1) || 0
      const s2 = parseInt(set.p2) || 0
      if (s1 > s2) p1Sets++
      else if (s2 > s1) p2Sets++
    }
    if (p1Sets > p2Sets) return parseInt(player1)
    if (p2Sets > p1Sets) return parseInt(player2)
    return null
  }

  async function submitMatch(e) {
    e.preventDefault()
    setError('')

    if (!player1 || !player2 || player1 === player2) {
      setError('Please select two different players')
      return
    }

    const winnerId = determineWinner()
    if (!winnerId) {
      setError('Could not determine winner - check set scores')
      return
    }

    const formattedSets = sets.map(s => {
      const set = {
        player1Score: parseInt(s.p1) || 0,
        player2Score: parseInt(s.p2) || 0
      }
      if (s.tb1 || s.tb2) {
        set.tiebreak = {
          player1Score: parseInt(s.tb1) || 0,
          player2Score: parseInt(s.tb2) || 0
        }
      }
      return set
    }).filter(s => s.player1Score > 0 || s.player2Score > 0)

    try {
      const res = await fetch(`${API_BASE}/matches`, {
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          player1Id: parseInt(player1),
          player2Id: parseInt(player2),
          sets: formattedSets,
          winnerId
        })
      })

      if (res.ok) {
        setPlayer1('')
        setPlayer2('')
        setSets([{ p1: '', p2: '', tb1: '', tb2: '' }])
        loadData()
        setView('standings')
      } else {
        const data = await res.json()
        setError(data.error || 'Failed to save match')
      }
    } catch (e) {
      setError('Failed to save match')
    }
  }

  async function submitPlayer(e) {
    e.preventDefault()
    setError('')

    if (!newPlayerName.trim()) {
      setError('Please enter your name')
      return
    }

    try {
      const res = await fetch(`${API_BASE}/players`, {
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newPlayerName.trim(),
          emoji: selectedEmoji
        })
      })

      if (res.ok) {
        setNewPlayerName('')
        setSelectedEmoji('🎾')
        loadData()
        setView('standings')
      } else {
        const data = await res.json()
        setError(data.error || 'Failed to join league')
      }
    } catch (e) {
      setError('Failed to join league')
    }
  }

  async function deleteMatch(id) {
    if (!confirm('Delete this match?')) return
    try {
      await fetch(`${API_BASE}/matches/${id}`, {
        method: 'DELETE',
        headers
      })
      loadData()
    } catch (e) {
      setError('Failed to delete match')
    }
  }

  function getPlayer(id) {
    return players.find(p => p.id === id) || { name: 'Unknown', emoji: '🎾' }
  }

  function formatMatch(match) {
    const p1 = getPlayer(match.player1Id)
    const p2 = getPlayer(match.player2Id)
    const isP1Winner = match.winnerId === match.player1Id
    const setsStr = match.sets.map(s => {
      let str = `${s.player1Score}-${s.player2Score}`
      if (s.tiebreak) {
        str += ` (${s.tiebreak.player1Score}-${s.tiebreak.player2Score})`
      }
      return str
    }).join(', ')

    return { p1, p2, isP1Winner, setsStr, date: new Date(match.date).toLocaleDateString() }
  }

  // Login screen
  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-tennis-green to-emerald-900 flex items-center justify-center p-4">
        <div className="bg-white/95 backdrop-blur rounded-3xl shadow-2xl p-8 w-full max-w-md">
          <div className="text-center mb-8">
            <div className="w-20 h-20 bg-tennis-yellow rounded-full mx-auto mb-4 flex items-center justify-center shadow-lg">
              <svg className="w-12 h-12 text-tennis-green" viewBox="0 0 100 100">
                <circle cx="50" cy="50" r="40" fill="none" stroke="currentColor" strokeWidth="4"/>
                <path d="M 20 50 Q 50 25, 80 50" stroke="currentColor" strokeWidth="3" fill="none"/>
                <path d="M 20 50 Q 50 75, 80 50" stroke="currentColor" strokeWidth="3" fill="none"/>
              </svg>
            </div>
            <h1 className="text-3xl font-bold text-tennis-green">Tennis Wit De Bois</h1>
            <p className="text-gray-500 mt-2">Enter passcode to access the league</p>
          </div>

          <form onSubmit={handleLogin}>
            <input
              type="password"
              value={passcode}
              onChange={e => setPasscode(e.target.value)}
              placeholder="Enter passcode"
              className="w-full px-4 py-3 rounded-xl border-2 border-gray-200 focus:border-tennis-green focus:outline-none text-lg mb-4"
            />
            {error && <p className="text-red-500 text-sm mb-4">{error}</p>}
            <button
              type="submit"
              className="w-full bg-tennis-green hover:bg-emerald-800 text-white font-semibold py-3 rounded-xl transition-colors"
            >
              Enter League
            </button>
          </form>
        </div>
      </div>
    )
  }

  // Main app
  return (
    <div className="min-h-screen bg-gradient-to-br from-tennis-green to-emerald-900">
      {/* Header */}
      <header className="bg-white/10 backdrop-blur-sm border-b border-white/20">
        <div className="max-w-4xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-tennis-yellow rounded-full flex items-center justify-center">
              <svg className="w-6 h-6 text-tennis-green" viewBox="0 0 100 100">
                <circle cx="50" cy="50" r="40" fill="none" stroke="currentColor" strokeWidth="6"/>
                <path d="M 20 50 Q 50 25, 80 50" stroke="currentColor" strokeWidth="4" fill="none"/>
                <path d="M 20 50 Q 50 75, 80 50" stroke="currentColor" strokeWidth="4" fill="none"/>
              </svg>
            </div>
            <h1 className="text-xl font-bold text-white text-shadow">Tennis Wit De Bois</h1>
          </div>
          <button onClick={logout} className="text-white/70 hover:text-white text-sm">
            Logout
          </button>
        </div>
      </header>

      {/* Navigation */}
      <nav className="bg-white/5 border-b border-white/10">
        <div className="max-w-4xl mx-auto px-4 flex gap-1 overflow-x-auto">
          {['standings', 'matches', 'add', 'join'].map(v => (
            <button
              key={v}
              onClick={() => setView(v)}
              className={`px-4 sm:px-6 py-3 font-medium transition-colors capitalize whitespace-nowrap ${
                view === v
                  ? 'text-tennis-yellow border-b-2 border-tennis-yellow'
                  : 'text-white/70 hover:text-white'
              }`}
            >
              {v === 'add' ? 'Add Result' : v === 'join' ? 'Join League' : v}
            </button>
          ))}
        </div>
      </nav>

      {/* Content */}
      <main className="max-w-4xl mx-auto p-4">
        {error && (
          <div className="bg-red-500/20 border border-red-500/50 text-white px-4 py-3 rounded-xl mb-4">
            {error}
          </div>
        )}

        {loading ? (
          <div className="text-center text-white py-12">Loading...</div>
        ) : view === 'standings' ? (
          <div className="space-y-4">
            {/* Leader spotlight */}
            {standings.length > 0 && standings[0].matchesPlayed > 0 && (
              <div className="bg-gradient-to-r from-yellow-400 to-amber-500 rounded-2xl p-6 text-center shadow-xl">
                <div className="text-6xl mb-2">{standings[0].emoji}</div>
                <div className="text-2xl font-bold text-yellow-900">{standings[0].name}</div>
                <div className="text-yellow-800 font-medium">Current Leader</div>
                <div className="flex justify-center gap-4 mt-3 text-yellow-900">
                  <span className="bg-white/30 px-3 py-1 rounded-full text-sm font-bold">
                    {standings[0].wins}W - {standings[0].losses}L
                  </span>
                  {standings[0].streak >= 2 && (
                    <span className="bg-white/30 px-3 py-1 rounded-full text-sm font-bold">
                      {standings[0].streak} streak
                    </span>
                  )}
                </div>
              </div>
            )}

            {/* Standings table */}
            <div className="bg-white rounded-2xl shadow-xl overflow-hidden">
              <div className="bg-tennis-green px-6 py-4">
                <h2 className="text-xl font-bold text-white">League Standings</h2>
              </div>
              {standings.length === 0 ? (
                <div className="px-6 py-12 text-center text-gray-500">
                  No players yet. Be the first to <button onClick={() => setView('join')} className="text-tennis-green underline">join the league</button>!
                </div>
              ) : (
                <>
                  {/* Mobile-friendly card view */}
                  <div className="divide-y divide-gray-100">
                    {standings.map((player, idx) => (
                      <div key={player.id} className={`p-4 ${idx < 3 ? 'bg-tennis-yellow/10' : ''}`}>
                        <div className="flex items-center gap-3">
                          <span className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold shrink-0 ${
                            idx === 0 ? 'bg-yellow-400 text-yellow-900' :
                            idx === 1 ? 'bg-gray-300 text-gray-700' :
                            idx === 2 ? 'bg-amber-600 text-white' :
                            'bg-gray-100 text-gray-500'
                          }`}>
                            {idx + 1}
                          </span>
                          <span className="text-2xl">{player.emoji}</span>
                          <div className="flex-1 min-w-0">
                            <div className="font-semibold text-gray-900 truncate">{player.name}</div>
                            <div className="text-sm text-gray-500">
                              {player.wins}W - {player.losses}L
                              {player.winRate > 0 && <span className="ml-2">({player.winRate}%)</span>}
                            </div>
                          </div>
                          <div className="text-right shrink-0">
                            <div className="bg-tennis-green text-white px-3 py-1 rounded-full text-sm font-bold">
                              {player.points} pts
                            </div>
                            {player.streak >= 2 && (
                              <div className="text-orange-500 text-xs font-bold mt-1">
                                {player.streak} win streak
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="bg-gray-50 px-6 py-3 text-sm text-gray-500">
                    3 pts per win | Tiebreaker: most matches played
                  </div>
                </>
              )}
            </div>

            {/* Hot streaks callout */}
            {standings.filter(p => p.streak >= 2).length > 0 && (
              <div className="bg-gradient-to-r from-orange-500 to-red-500 rounded-2xl p-4 shadow-xl">
                <div className="text-white font-bold mb-2">On Fire</div>
                <div className="flex flex-wrap gap-2">
                  {standings.filter(p => p.streak >= 2).map(p => (
                    <span key={p.id} className="bg-white/20 px-3 py-1 rounded-full text-white text-sm">
                      {p.emoji} {p.name} ({p.streak})
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : view === 'matches' ? (
          <div className="bg-white rounded-2xl shadow-xl overflow-hidden">
            <div className="bg-tennis-green px-6 py-4">
              <h2 className="text-xl font-bold text-white">Match History</h2>
            </div>
            {matches.length === 0 ? (
              <div className="px-6 py-12 text-center text-gray-500">
                No matches recorded yet. Be the first to add a result!
              </div>
            ) : (
              <div className="divide-y divide-gray-100">
                {[...matches].reverse().map(match => {
                  const { p1, p2, isP1Winner, setsStr, date } = formatMatch(match)
                  return (
                    <div key={match.id} className="px-6 py-4 hover:bg-gray-50 transition-colors">
                      <div className="flex items-center justify-between">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-1 flex-wrap">
                            <span className={`font-semibold ${isP1Winner ? 'text-tennis-green' : 'text-gray-600'}`}>
                              {p1.emoji} {p1.name} {isP1Winner && '✓'}
                            </span>
                            <span className="text-gray-400">vs</span>
                            <span className={`font-semibold ${!isP1Winner ? 'text-tennis-green' : 'text-gray-600'}`}>
                              {p2.emoji} {p2.name} {!isP1Winner && '✓'}
                            </span>
                          </div>
                          <div className="text-sm text-gray-500">
                            <span className="font-mono bg-gray-100 px-2 py-0.5 rounded">{setsStr}</span>
                            <span className="ml-3">{date}</span>
                          </div>
                        </div>
                        <button
                          onClick={() => deleteMatch(match.id)}
                          className="text-gray-400 hover:text-red-500 p-2"
                          title="Delete match"
                        >
                          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                          </svg>
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        ) : view === 'join' ? (
          <div className="bg-white rounded-2xl shadow-xl overflow-hidden">
            <div className="bg-tennis-green px-6 py-4">
              <h2 className="text-xl font-bold text-white">Join the League</h2>
            </div>
            <form onSubmit={submitPlayer} className="p-6 space-y-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Your Name</label>
                <input
                  type="text"
                  value={newPlayerName}
                  onChange={e => setNewPlayerName(e.target.value)}
                  placeholder="Enter your name"
                  className="w-full px-4 py-3 rounded-xl border-2 border-gray-200 focus:border-tennis-green focus:outline-none text-lg"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-3">Pick Your Emoji</label>
                <div className="grid grid-cols-8 gap-2">
                  {EMOJI_OPTIONS.map(emoji => (
                    <button
                      key={emoji}
                      type="button"
                      onClick={() => setSelectedEmoji(emoji)}
                      className={`text-2xl p-2 rounded-xl transition-all ${
                        selectedEmoji === emoji
                          ? 'bg-tennis-green scale-110 shadow-lg'
                          : 'bg-gray-100 hover:bg-gray-200'
                      }`}
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
              </div>

              <div className="bg-gray-50 rounded-xl p-4 flex items-center gap-4">
                <span className="text-4xl">{selectedEmoji}</span>
                <span className="text-xl font-medium text-gray-700">
                  {newPlayerName || 'Your name here'}
                </span>
              </div>

              <button
                type="submit"
                className="w-full bg-tennis-green hover:bg-emerald-800 text-white font-semibold py-4 rounded-xl transition-colors text-lg"
              >
                Join League
              </button>
            </form>

            {players.length > 0 && (
              <div className="border-t px-6 py-4">
                <p className="text-sm text-gray-500 mb-2">Already in the league:</p>
                <div className="flex flex-wrap gap-2">
                  {players.map(p => (
                    <span key={p.id} className="bg-gray-100 px-3 py-1 rounded-full text-sm">
                      {p.emoji} {p.name}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="bg-white rounded-2xl shadow-xl overflow-hidden">
            <div className="bg-tennis-green px-6 py-4">
              <h2 className="text-xl font-bold text-white">Add Match Result</h2>
            </div>
            {players.length < 2 ? (
              <div className="px-6 py-12 text-center text-gray-500">
                Need at least 2 players to record a match. <button onClick={() => setView('join')} className="text-tennis-green underline">Join the league</button> first!
              </div>
            ) : (
              <form onSubmit={submitMatch} className="p-6 space-y-6">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Player 1</label>
                    <select
                      value={player1}
                      onChange={e => setPlayer1(e.target.value)}
                      className="w-full px-4 py-3 rounded-xl border-2 border-gray-200 focus:border-tennis-green focus:outline-none"
                    >
                      <option value="">Select player</option>
                      {players.map(p => (
                        <option key={p.id} value={p.id}>{p.emoji} {p.name}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Player 2</label>
                    <select
                      value={player2}
                      onChange={e => setPlayer2(e.target.value)}
                      className="w-full px-4 py-3 rounded-xl border-2 border-gray-200 focus:border-tennis-green focus:outline-none"
                    >
                      <option value="">Select player</option>
                      {players.map(p => (
                        <option key={p.id} value={p.id}>{p.emoji} {p.name}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-3">Set Scores</label>
                  <div className="space-y-3">
                    {sets.map((set, idx) => (
                      <div key={idx} className="flex items-center gap-3 flex-wrap">
                        <span className="text-sm text-gray-500 w-16">Set {idx + 1}</span>
                        <input
                          type="number"
                          min="0"
                          max="7"
                          value={set.p1}
                          onChange={e => updateSet(idx, 'p1', e.target.value)}
                          placeholder="P1"
                          className="w-16 px-3 py-2 rounded-lg border-2 border-gray-200 focus:border-tennis-green focus:outline-none text-center"
                        />
                        <span className="text-gray-400">-</span>
                        <input
                          type="number"
                          min="0"
                          max="7"
                          value={set.p2}
                          onChange={e => updateSet(idx, 'p2', e.target.value)}
                          placeholder="P2"
                          className="w-16 px-3 py-2 rounded-lg border-2 border-gray-200 focus:border-tennis-green focus:outline-none text-center"
                        />
                        {(parseInt(set.p1) === 7 || parseInt(set.p2) === 7) && (
                          <>
                            <span className="text-sm text-gray-500 ml-2">TB:</span>
                            <input
                              type="number"
                              min="0"
                              value={set.tb1}
                              onChange={e => updateSet(idx, 'tb1', e.target.value)}
                              placeholder="P1"
                              className="w-14 px-2 py-2 rounded-lg border-2 border-amber-300 focus:border-amber-500 focus:outline-none text-center text-sm"
                            />
                            <span className="text-gray-400">-</span>
                            <input
                              type="number"
                              min="0"
                              value={set.tb2}
                              onChange={e => updateSet(idx, 'tb2', e.target.value)}
                              placeholder="P2"
                              className="w-14 px-2 py-2 rounded-lg border-2 border-amber-300 focus:border-amber-500 focus:outline-none text-center text-sm"
                            />
                          </>
                        )}
                        {sets.length > 1 && (
                          <button
                            type="button"
                            onClick={() => removeSet(idx)}
                            className="text-gray-400 hover:text-red-500"
                          >
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                            </svg>
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                  {sets.length < 5 && (
                    <button
                      type="button"
                      onClick={addSet}
                      className="mt-3 text-sm text-tennis-green hover:text-emerald-700 font-medium"
                    >
                      + Add another set
                    </button>
                  )}
                </div>

                <button
                  type="submit"
                  className="w-full bg-tennis-green hover:bg-emerald-800 text-white font-semibold py-4 rounded-xl transition-colors text-lg"
                >
                  Save Match Result
                </button>
              </form>
            )}
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="text-center py-8">
        <div className="text-white/70 text-sm font-medium">Tennis Wit De Bois</div>
        <div className="text-white/40 text-xs mt-1">Get out there and play</div>
      </footer>
    </div>
  )
}

export default App
