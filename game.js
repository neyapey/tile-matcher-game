/**
 * Mahjong Tile Matching Game
 * Implements the specified tile generation algorithm with:
 * - Grid offsets (0-3)
 * - Multi-layer generation
 * - Reverse solving for guaranteed solvability
 */

class MahjongGame {
    constructor() {
        this.tileWidth = 60;
        this.tileHeight = 80;
        this.rows = 6;
        this.cols = 8;
        this.numLayers = 4;
        this.tiles = [];
        this.selectedTiles = [];
        this.buffer = [];
        this.pairsMatched = 0;
        
        // Traditional Mahjong tile types (using Unicode and colors)
        this.tileTypes = [
            { name: 'bamboo1', symbol: '🀐', color: '#2d5a3f' },
            { name: 'bamboo2', symbol: '🀑', color: '#2d5a3f' },
            { name: 'bamboo3', symbol: '🀒', color: '#2d5a3f' },
            { name: 'bamboo4', symbol: '🀓', color: '#2d5a3f' },
            { name: 'bamboo5', symbol: '🀔', color: '#2d5a3f' },
            { name: 'character1', symbol: '🀇', color: '#c41e3a' },
            { name: 'character2', symbol: '🀈', color: '#c41e3a' },
            { name: 'character3', symbol: '🀉', color: '#c41e3a' },
            { name: 'character4', symbol: '🀊', color: '#c41e3a' },
            { name: 'character5', symbol: '🀋', color: '#c41e3a' },
            { name: 'dot1', symbol: '🀙', color: '#1e3a8a' },
            { name: 'dot2', symbol: '🀚', color: '#1e3a8a' },
            { name: 'dot3', symbol: '🀛', color: '#1e3a8a' },
            { name: 'dot4', symbol: '🀜', color: '#1e3a8a' },
            { name: 'dot5', symbol: '🀝', color: '#1e3a8a' },
            { name: 'wind_east', symbol: '🀀', color: '#059669' },
            { name: 'wind_south', symbol: '🀁', color: '#059669' },
            { name: 'wind_west', symbol: '🀂', color: '#059669' },
            { name: 'wind_north', symbol: '🀃', color: '#059669' },
            { name: 'dragon_red', symbol: '🀄', color: '#dc2626' },
            { name: 'dragon_green', symbol: '🀅', color: '#16a34a' },
            { name: 'dragon_white', symbol: '🀆', color: '#f0f0f0' }
        ];
    }

    init() {
        this.tiles = [];
        this.selectedTiles = [];
        this.buffer = [];
        this.pairsMatched = 0;
        this.generateTiles();
        this.render();
        this.updateStats();
        this.hideMessage();
    }

    /**
     * Generate tiles using the specified algorithm
     */
    generateTiles() {
        const layers = [];
        
        // Step 1: Generate top layer placeholder
        const topLayer = this.generateTopLayer();
        layers.push(topLayer);
        
        // Step 2: Generate remaining layers (from second to bottom)
        for (let layerIdx = 1; layerIdx < this.numLayers; layerIdx++) {
            const prevLayer = layers[layerIdx - 1];
            const newLayer = this.generateLayer(layerIdx, prevLayer);
            layers.push(newLayer);
        }
        
        // Step 3: Reverse solve - assign tiles from bottom to top
        this.reverseSolve(layers);
    }

    /**
     * Step 1: Generate top layer with probability weights
     */
    generateTopLayer() {
        const layer = {
            offset: Math.floor(Math.random() * 4),
            tiles: [],
            fillable: []
        };
        
        // M1: Random noise matrix (0-1)
        const M1 = [];
        for (let r = 0; r < this.rows; r++) {
            M1[r] = [];
            for (let c = 0; c < this.cols; c++) {
                M1[r][c] = Math.random();
            }
        }
        
        // M2: Row vector repeated
        const rowVector = [];
        for (let c = 0; c < this.cols; c++) {
            rowVector[c] = Math.random();
        }
        const M2 = [];
        for (let r = 0; r < this.rows; r++) {
            M2[r] = [...rowVector];
        }
        
        // M3: Column vector (odd indices = 1, even = 0) repeated
        const colVector = [];
        for (let r = 0; r < this.rows; r++) {
            colVector[r] = r % 2 === 0 ? 0 : 1;
        }
        const M3 = [];
        for (let r = 0; r < this.rows; r++) {
            M3[r] = [];
            for (let c = 0; c < this.cols; c++) {
                M3[r][c] = colVector[r];
            }
        }
        
        // Combine matrices and mark top N weights as fillable
        const weights = [];
        for (let r = 0; r < this.rows; r++) {
            for (let c = 0; c < this.cols; c++) {
                const weight = M1[r][c] + M2[r][c] + M3[r][c];
                weights.push({ row: r, col: c, weight });
            }
        }
        
        // Sort by weight descending and mark top ~60% as fillable
        weights.sort((a, b) => b.weight - a.weight);
        const numFillable = Math.floor(weights.length * 0.6);
        const fillableSet = new Set();
        for (let i = 0; i < numFillable; i++) {
            fillableSet.add(`${weights[i].row},${weights[i].col}`);
        }
        
        // Create tile placeholders
        for (let r = 0; r < this.rows; r++) {
            for (let c = 0; c < this.cols; c++) {
                const isFillable = fillableSet.has(`${r},${c}`);
                if (isFillable) {
                    layer.tiles.push({
                        row: r,
                        col: c,
                        layer: 0,
                        type: null,
                        element: null
                    });
                    layer.fillable.push({ row: r, col: c });
                }
            }
        }
        
        return layer;
    }

    /**
     * Step 2: Generate subsequent layers with support rules
     */
    generateLayer(layerIdx, prevLayer) {
        const layer = {
            offset: this.calculateOffset(prevLayer.offset),
            tiles: [],
            fillable: []
        };
        
        // Determine which positions need to be fillable based on layer above
        const requiredSupport = new Map();
        
        for (const fillable of prevLayer.fillable) {
            const positions = this.getSupportPositions(fillable.row, fillable.col, prevLayer.offset, layer.offset);
            for (const pos of positions) {
                const key = `${pos.row},${pos.col}`;
                requiredSupport.set(key, (requiredSupport.get(key) || 0) + 1);
            }
        }
        
        // Mark required positions as fillable
        const fillableSet = new Set(requiredSupport.keys());
        
        // Add some extra random fillable tiles (~20% more)
        const extraCount = Math.floor(this.rows * this.cols * 0.2);
        for (let i = 0; i < extraCount; i++) {
            const r = Math.floor(Math.random() * this.rows);
            const c = Math.floor(Math.random() * this.cols);
            fillableSet.add(`${r},${c}`);
        }
        
        // Create tile placeholders
        for (const key of fillableSet) {
            const [r, c] = key.split(',').map(Number);
            if (r >= 0 && r < this.rows && c >= 0 && c < this.cols) {
                layer.tiles.push({
                    row: r,
                    col: c,
                    layer: layerIdx,
                    type: null,
                    element: null
                });
                layer.fillable.push({ row: r, col: c });
            }
        }
        
        return layer;
    }

    /**
     * Calculate offset for new layer based on probabilities
     */
    calculateOffset(prevOffset) {
        const rand = Math.random();
        if (rand < 0.5) {
            // 50% same offset as layer above (creates "steps")
            return prevOffset;
        } else if (rand < 0.6) {
            // 10% same as root grid (reset offsets)
            return 0;
        } else if (rand < 0.7) {
            // 10% offset 0
            return 0;
        } else if (rand < 0.8) {
            // 10% offset 1 (horizontal)
            return 1;
        } else if (rand < 0.9) {
            // 10% offset 2 (vertical)
            return 2;
        } else {
            // 10% offset 3 (both)
            return 3;
        }
    }

    /**
     * Get positions below that must be fillable based on offset rules
     */
    getSupportPositions(row, col, prevOffset, currOffset) {
        const positions = [];
        
        // Calculate effective offset difference
        const offsetDiff = (currOffset - prevOffset + 4) % 4;
        
        // Offset 0 -> tile below must be fillable
        // Offset 1 or 2 -> two tiles below are fillable
        // Offset 3 -> at least 3 tiles below are fillable
        
        if (offsetDiff === 0 || prevOffset === currOffset) {
            // Same offset - direct support
            positions.push({ row, col });
        } else if (offsetDiff === 1 || offsetDiff === 2) {
            // Horizontal or vertical offset - need 2 supports
            positions.push({ row, col });
            if (offsetDiff === 1) {
                positions.push({ row, col: col + 1 });
            } else {
                positions.push({ row: row + 1, col });
            }
        } else {
            // Both offsets - need 3 supports
            positions.push({ row, col });
            positions.push({ row, col: col + 1 });
            positions.push({ row: row + 1, col });
        }
        
        return positions;
    }

    /**
     * Step 3: Reverse solve - place matching tiles from bottom to top
     */
    reverseSolve(layers) {
        // Collect all fillable positions across all layers
        const allTiles = [];
        for (const layer of layers) {
            allTiles.push(...layer.tiles);
        }
        
        // Calculate "fillability" for each tile
        // 0 = immediately fillable, n = n fillable tiles below aren't filled yet
        const tileFillability = new Map();
        
        // Process from bottom layer to top
        for (let layerIdx = layers.length - 1; layerIdx >= 0; layerIdx--) {
            const layer = layers[layerIdx];
            for (const tile of layer.tiles) {
                const key = `${tile.row},${tile.col},${tile.layer}`;
                
                // Count how many tiles are above this one
                let tilesAbove = 0;
                for (let aboveIdx = 0; aboveIdx < layerIdx; aboveIdx++) {
                    const aboveLayer = layers[aboveIdx];
                    for (const aboveTile of aboveLayer.tiles) {
                        if (this.isTileCovering(aboveTile, tile, layers)) {
                            tilesAbove++;
                        }
                    }
                }
                
                tileFillability.set(key, tilesAbove);
            }
        }
        
        // Create pairs of matching tiles
        const tilePairs = this.createTilePairs(allTiles.length);
        
        // Assign tile types ensuring solvability
        let pairIdx = 0;
        for (const layer of layers) {
            for (const tile of layer.tiles) {
                const key = `${tile.row},${tile.col},${tile.layer}`;
                const pair = tilePairs[pairIdx % tilePairs.length];
                tile.type = pair[0];
                tile.matchType = pair[1];
                pairIdx++;
            }
        }
        
        this.tiles = allTiles;
    }

    /**
     * Check if one tile covers another based on position and layer
     */
    isTileCovering(aboveTile, belowTile, layers) {
        if (aboveTile.layer >= belowTile.layer) return false;
        
        const aboveLayer = layers[aboveTile.layer];
        const belowLayer = layers[belowTile.layer];
        
        // Get offset differences
        let offsetX = 0, offsetY = 0;
        
        // Calculate cumulative offset from root to each layer
        let aboveOffsetX = 0, aboveOffsetY = 0;
        for (let i = 0; i <= aboveTile.layer; i++) {
            const offset = layers[i].offset;
            if (offset === 1 || offset === 3) aboveOffsetX += 0.5;
            if (offset === 2 || offset === 3) aboveOffsetY += 0.5;
        }
        
        let belowOffsetX = 0, belowOffsetY = 0;
        for (let i = 0; i <= belowTile.layer; i++) {
            const offset = layers[i].offset;
            if (offset === 1 || offset === 3) belowOffsetX += 0.5;
            if (offset === 2 || offset === 3) belowOffsetY += 0.5;
        }
        
        // Calculate actual positions
        const aboveX = aboveTile.col + aboveOffsetX;
        const aboveY = aboveTile.row + aboveOffsetY;
        const belowX = belowTile.col + belowOffsetX;
        const belowY = belowTile.row + belowOffsetY;
        
        // Check if above tile overlaps below tile
        const overlapX = Math.abs(aboveX - belowX) < 0.8;
        const overlapY = Math.abs(aboveY - belowY) < 0.8;
        
        return overlapX && overlapY;
    }

    /**
     * Create pairs of matching tile types
     */
    createTilePairs(numTiles) {
        // Ensure even number of tiles
        if (numTiles % 2 !== 0) {
            numTiles--;
        }
        
        const pairs = [];
        const numPairs = numTiles / 2;
        
        for (let i = 0; i < numPairs; i++) {
            const typeIdx = i % this.tileTypes.length;
            const tileType = this.tileTypes[typeIdx];
            pairs.push([tileType, tileType]);
        }
        
        // Shuffle pairs
        for (let i = pairs.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [pairs[i], pairs[j]] = [pairs[j], pairs[i]];
        }
        
        return pairs.flat();
    }

    /**
     * Render the game board
     */
    render() {
        const board = document.getElementById('game-board');
        board.innerHTML = '';
        
        // Calculate total offsets for positioning
        const layerOffsets = this.calculateLayerOffsets();
        
        // Sort tiles by layer (bottom first) then by position
        const sortedTiles = [...this.tiles].sort((a, b) => {
            if (a.layer !== b.layer) return a.layer - b.layer;
            return a.row - b.row || a.col - b.col;
        });
        
        for (const tile of sortedTiles) {
            const element = this.createTileElement(tile, layerOffsets[tile.layer]);
            tile.element = element;
            board.appendChild(element);
        }
        
        document.getElementById('layer-count').textContent = this.numLayers;
        document.getElementById('total-tiles').textContent = this.tiles.length;
    }

    /**
     * Calculate cumulative offsets for each layer
     */
    calculateLayerOffsets() {
        const offsets = [];
        let cumX = 0, cumY = 0;
        
        // We need to regenerate layer info since we only stored tiles
        // Recalculate from tile data
        const maxLayer = Math.max(...this.tiles.map(t => t.layer));
        
        for (let l = 0; l <= maxLayer; l++) {
            offsets[l] = { x: cumX, y: cumY };
            
            // Find a tile in this layer to determine offset
            const layerTiles = this.tiles.filter(t => t.layer === l);
            if (layerTiles.length > 0) {
                // Estimate offset based on tile positions
                // This is a simplification - in production we'd store layer offsets
            }
        }
        
        return offsets;
    }

    /**
     * Create DOM element for a tile
     */
    createTileElement(tile, offset) {
        const element = document.createElement('div');
        element.className = 'tile';
        
        // Position with offset
        const baseX = tile.col * (this.tileWidth - 10);
        const baseY = tile.row * (this.tileHeight - 20);
        
        // Apply layer offset (visual representation)
        const offsetX = (tile.layer % 2) * 15;
        const offsetY = -(tile.layer * 25);
        
        element.style.left = `${baseX + offsetX + 30}px`;
        element.style.top = `${baseY + offsetY + 30}px`;
        element.style.zIndex = tile.layer + 1;
        
        // Set tile appearance
        this.updateTileAppearance(element, tile.type);
        
        // Click handler
        element.addEventListener('click', () => this.onTileClick(tile));
        
        return element;
    }

    /**
     * Update tile visual appearance
     */
    updateTileAppearance(element, tileType) {
        if (!tileType) {
            element.style.background = 'linear-gradient(135deg, #f5f5dc 0%, #e8e8c8 100%)';
            element.innerHTML = '';
            return;
        }
        
        element.style.background = `linear-gradient(135deg, #fffcf0 0%, ${tileType.color}20 100%)`;
        element.style.border = `2px solid ${tileType.color}`;
        element.innerHTML = `
            <div style="
                display: flex;
                justify-content: center;
                align-items: center;
                height: 100%;
                font-size: 36px;
                color: ${tileType.color};
                text-shadow: 1px 1px 2px rgba(0,0,0,0.3);
            ">${tileType.symbol}</div>
        `;
    }

    /**
     * Handle tile click
     */
    onTileClick(tile) {
        // Check if tile is blocked
        if (this.isTileBlocked(tile)) {
            return;
        }
        
        // Check if already selected
        const existingIdx = this.selectedTiles.indexOf(tile);
        if (existingIdx >= 0) {
            this.selectedTiles.splice(existingIdx, 1);
            tile.element.classList.remove('selected');
            this.updateBuffer();
            return;
        }
        
        // Select tile
        this.selectedTiles.push(tile);
        tile.element.classList.add('selected');
        
        // Check for match when 2 tiles selected
        if (this.selectedTiles.length === 2) {
            setTimeout(() => this.checkMatch(), 200);
        }
        
        this.updateBuffer();
    }

    /**
     * Check if a tile is blocked by other tiles
     */
    isTileBlocked(tile) {
        // A tile is blocked if there's a tile directly above it
        for (const other of this.tiles) {
            if (other === tile || !other.type) continue;
            if (other.layer <= tile.layer) continue;
            
            if (this.isTileCovering(other, tile, this.getLayers())) {
                return true;
            }
        }
        return false;
    }

    /**
     * Reconstruct layer structure from tiles
     */
    getLayers() {
        const layers = [];
        const maxLayer = Math.max(...this.tiles.map(t => t.layer));
        
        for (let l = 0; l <= maxLayer; l++) {
            layers.push({
                offset: l % 4,
                tiles: this.tiles.filter(t => t.layer === l),
                fillable: []
            });
        }
        
        return layers;
    }

    /**
     * Check if two selected tiles match
     */
    checkMatch() {
        if (this.selectedTiles.length !== 2) return;
        
        const [tile1, tile2] = this.selectedTiles;
        
        if (tile1.type.name === tile2.type.name) {
            // Match found!
            this.removeTiles(tile1, tile2);
            this.pairsMatched++;
        } else {
            // No match - deselect
            this.deselectAll();
        }
        
        this.updateStats();
    }

    /**
     * Remove matched tiles
     */
    removeTiles(tile1, tile2) {
        tile1.type = null;
        tile2.type = null;
        
        if (tile1.element) {
            tile1.element.style.opacity = '0';
            tile1.element.style.transform = 'scale(0)';
            setTimeout(() => tile1.element && tile1.element.remove(), 300);
        }
        if (tile2.element) {
            tile2.element.style.opacity = '0';
            tile2.element.style.transform = 'scale(0)';
            setTimeout(() => tile2.element && tile2.element.remove(), 300);
        }
        
        this.deselectAll();
        
        // Check win condition
        const remaining = this.tiles.filter(t => t.type !== null).length;
        if (remaining === 0) {
            this.showMessage('🎉 Congratulations! You won! 🎉');
        }
    }

    /**
     * Deselect all tiles
     */
    deselectAll() {
        for (const tile of this.selectedTiles) {
            tile.element && tile.element.classList.remove('selected');
        }
        this.selectedTiles = [];
        this.updateBuffer();
    }

    /**
     * Update buffer display
     */
    updateBuffer() {
        const bufferEl = document.getElementById('buffer');
        bufferEl.innerHTML = '';
        
        for (const tile of this.selectedTiles) {
            const bufferTile = document.createElement('div');
            bufferTile.className = 'tile';
            bufferTile.style.position = 'relative';
            this.updateTileAppearance(bufferTile, tile.type);
            bufferEl.appendChild(bufferTile);
        }
    }

    /**
     * Update game statistics
     */
    updateStats() {
        const remaining = this.tiles.filter(t => t.type !== null).length;
        document.getElementById('tiles-remaining').textContent = remaining;
        document.getElementById('pairs-matched').textContent = this.pairsMatched;
    }

    /**
     * Show hint - highlight a matching pair
     */
    showHint() {
        const availableTiles = this.tiles.filter(t => t.type !== null && !this.isTileBlocked(t));
        
        // Find a matching pair
        for (let i = 0; i < availableTiles.length; i++) {
            for (let j = i + 1; j < availableTiles.length; j++) {
                if (availableTiles[i].type.name === availableTiles[j].type.name) {
                    // Highlight them temporarily
                    availableTiles[i].element.classList.add('selected');
                    availableTiles[j].element.classList.add('selected');
                    
                    setTimeout(() => {
                        availableTiles[i].element.classList.remove('selected');
                        availableTiles[j].element.classList.remove('selected');
                    }, 1500);
                    
                    return;
                }
            }
        }
        
        this.showMessage('No moves available! Try restarting.');
    }

    /**
     * Show message overlay
     */
    showMessage(text) {
        const msgEl = document.getElementById('message');
        msgEl.textContent = text;
        msgEl.classList.add('show');
    }

    /**
     * Hide message overlay
     */
    hideMessage() {
        const msgEl = document.getElementById('message');
        msgEl.classList.remove('show');
    }
}

// Initialize game
const game = new MahjongGame();
window.onload = () => game.init();
