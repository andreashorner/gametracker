# Game tracking website spec

## Prerequisites

- must be hostable on GitHub Pages
  - **Decision:** GitHub Pages serves any static build, so no single HTML file is needed. The site lives under `/gametracker/` and uses hash routing. Pages is served over HTTPS, so PWA install works.
- which framework is best for this? React?
  - **Decision:** React + Vite + TypeScript, with a Vite PWA plugin for install and offline support. Each game is a self-contained module so adding new games is easy.

## General

- website that allows tracking of scores in board games and card games
- must have different sections for different games
- must be easily extendable with new games
- must be hostable on GitHub Pages (see Prerequisites)
- must be responsive for desktop and mobile
- must be installable as a PWA on mobile
- past games must be saved in local storage
  - each game shows a button that allows viewing of past games
  - past game view shows the players, the scores, and the progress of scores across individual rounds (if applicable to the game)
  - past games can be moved back to in-progress play with their saved scores and round state; Wizard games that completed all rounds stay in past games
  - past games can be deleted; no export/backup in v1
- in-progress games autosave and resume after closing the app
- scores from earlier rounds can be edited (tap the cell)
- site must have no account/signup features or gates
- site must remember the set of players across games and suggest them when starting a new game
  - one click should apply the whole set of players
  - the last 10 player sets are kept, each can be deleted
- site must be translated to English and German, language can be switched and is saved locally
  - without a saved choice, use the first supported browser language, or English if none match
- site should support light and dark mode, the setting is saved locally, defaults to the system setting

## Initial game support

### 1. Scorepad (Punkteblock in German)

For games that are played in multiple rounds where players gain or lose points until one player reaches a certain target score.

Flow:
- user presses button to start a new game
- user enters the names of all players
  - previous player name sets are suggested from local storage (see General)
- user enters a positive or negative whole-number target score (between −1,000,000 and 1,000,000, excluding zero)
- the first round starts immediately and shows a table of the players next to a field where the user can enter the score of that player
  - round scores may be positive, negative, or zero regardless of the target
- when all scores are entered, a button becomes available to move on
- on the next screen the current tally is displayed with a table of points per round
  - if a player's total is at or above a positive target, or at or below a negative target, a message is shown and a button to start a new game or keep playing is shown
    - the highest total wins for a positive target and the lowest total wins for a negative target; ties are shared
    - after choosing "keep playing", no more win prompts are shown; the user ends the game manually
  - if no player has reached the target score, a button to move to the next round is shown
- the next round again shows the score input fields and the loop repeats

### 2. Wizard

- user presses button to start a new game
- user enters the names of all players
  - previous player name sets are suggested from local storage (see General)
- the order of players can be rearranged for this game (the order does not need to be saved as a new set for future selection)
- a game with 3 players has 20 rounds, 4 players 15, 5 players 12, and 6 players 10 (only these player numbers are supported)
- the player who starts the round rotates each round
- the first round starts immediately, pick a random player
- each successive round, select the next player from the list to start the round (loop back at the end of the list)
- in the first round, each player receives 1 card, in the second 2 cards, and so on
- at the start of each round, each player needs to predict how many tricks they will take
  - each bid must be a whole number from 0 to the round's card count; the total of all bids is unrestricted
- after all players have predicted, the round starts
- at the end of the round, show a table with each player and an input for how many tricks they really took
  - the actual tricks must add up to the round's card count before moving on
- if the prediction was correct, the player receives 20 points, plus 10 points for each trick
- if the prediction was incorrect, the player receives -10 points for each trick of difference between predicted and actual tricks
- when all tricks are entered, a button becomes available to move on
- on the next screen the current tally is displayed with a table of points per round
- after the last round, the final ranking and winner are shown and the game is saved to past games
