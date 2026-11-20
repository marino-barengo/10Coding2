const layer = document.querySelector(".tile-layer");
const gallery = document.querySelector(".scroll-gallery-page .gallery");

if (layer && gallery) {
    const cell = 50;
    const colors = [
        "#e85c4a", "#e6b84b", "#5b8f75", "#5274ae",
        "#a55b91", "#da46b3", "#b22c54"
    ];
    const gridColumns = Math.max(1, Math.floor((gallery.clientWidth - cell * 3) / (cell * 2)));
    const tileCount = gridColumns * 3 + 1;
    const featuredIndex = tileCount - 1;
    const heights = [50, 50, 75, 50, 75, 50, 50, 75, 50, 50, 75, 50];
    const tiles = [];
    const frames = [];
    let gridPositions = [];
    let scrollSpeed = 0;
    let stackFactor = 0;
    let targetStackFactor = 0;
    let lastScroll = window.scrollY;
    let anchorScroll = window.scrollY;
    let lastScrollTime = performance.now();
    let settleTimer;
    let framePending = false;

    function createFrames() {
        for (let i = 0; i < tileCount; i++) {
            const width = i === featuredIndex ? 300 : 50;
            const height = i === featuredIndex ? 500 : heights[i % heights.length];
            const tile = document.createElement("div");
            tile.className = "tile";
            tile.style.width = `${width}px`;
            tile.style.height = `${height}px`;
            tile.style.backgroundColor = colors[i % colors.length];
            tile.setAttribute("aria-label", `Farbfläche ${i + 1}`);
            layer.append(tile);
            tiles.push(tile);
            frames.push({ width, height });
        }
    }

    function makeGridPositions() {
        const positions = [];
        const leftMargin = cell * 2;
        const rightMargin = cell;
        const rowWidthLimit = gallery.clientWidth - rightMargin;
        const rows = [];
        let row = [];
        let rowWidth = 0;

        frames.forEach(({ width, height }, i) => {
            if (i === featuredIndex) {
                return;
            }

            if (row.length && leftMargin + rowWidth + width + cell > rowWidthLimit) {
                rows.push(row);
                row = [];
                rowWidth = 0;
            }

            row.push({ index: i, width, height });
            rowWidth += width + cell;
        });

        if (row.length) rows.push(row);

        let y = -cell; // Die ganze Komposition rückt eine 50-px-Rasterzeile nach oben.
        rows.forEach((items, rowIndex) => {
            const rowHeight = Math.max(...items.map((item) => item.height));

            if (rowIndex % 2 === 0) {
                let x = leftMargin;
                items.forEach(({ index, width }) => {
                    positions[index] = { x, y };
                    x += width + cell;
                });
            } else {
                let x = rowWidthLimit;
                [...items].reverse().forEach(({ index, width }) => {
                    x -= width;
                    positions[index] = { x, y };
                    x -= cell;
                });
            }

            y += Math.ceil((rowHeight + cell) / cell) * cell;
        });

        positions[featuredIndex] = {
            x: Math.max(0, Math.floor((gallery.clientWidth - frames[featuredIndex].width - cell) / cell) * cell),
            y: Math.max(0, Math.floor((gallery.clientHeight - frames[featuredIndex].height - cell * 2) / cell) * cell)
        };

        return positions;
    }

    function showGrid() {
        gridPositions = makeGridPositions();
        tiles.forEach((tile, i) => {
            tile.style.left = `${gridPositions[i].x}px`;
            tile.style.top = `${gridPositions[i].y}px`;
            tile.style.zIndex = String(i + 1);
        });
    }

    function wrap(value, length) {
        return ((value % length) + length) % length;
    }

    function showMovingBand() {
        const width = gallery.clientWidth;
        const height = gallery.clientHeight;
        const scrollDelta = window.scrollY - anchorScroll;
        const blend = Math.min(Math.abs(scrollDelta) / 180, 1);
        stackFactor += (targetStackFactor - stackFactor) * 0.2;
        const rowSpacing = Math.min(300, Math.max(180, height * 0.4));
        const radius = rowSpacing / 2;
        const arcLength = Math.PI * radius;
        const rowLength = width + arcLength;
        const baseStep = (rowLength * 3) / (tiles.length - 1);
        const step = baseStep * (1 - stackFactor * 0.95);
        let loopRows = Math.ceil(height / rowSpacing) + 2;
        if (loopRows % 2 !== 0) loopRows++;
        const loopHeight = loopRows * rowSpacing;

        tiles.forEach((tile, i) => {
            const { width: frameWidth, height: frameHeight } = frames[i];
            // Die Frames laufen links-nach-rechts, rechts-nach-links und setzen sich so fort.
            const distance = i * step + scrollDelta * 1.2;
            const grid = gridPositions[i];
            const row = Math.floor(distance / rowLength);
            const withinRow = wrap(distance, rowLength);
            const visualRow = wrap(row, loopRows);
            const rowY = visualRow * rowSpacing;
            const leftToRight = wrap(row, 2) === 0;
            let centerX;
            let centerY;

            if (withinRow <= width) {
                centerX = leftToRight ? withinRow : width - withinRow;
                centerY = rowY;
            } else {
                const turn = Math.min((withinRow - width) / arcLength, 1) * Math.PI;
                centerX = leftToRight
                    ? width + radius * Math.sin(turn)
                    : -radius * Math.sin(turn);
                centerY = rowY + radius * (1 - Math.cos(turn));
            }

            // Gerade Bahnstücke wechseln sich mit weichen U-Kurven ab.
            const pathX = centerX - frameWidth / 2;
            const pathY = wrap(centerY, loopHeight) - frameHeight;
            const x = grid.x + (pathX - grid.x) * blend;
            const y = grid.y + (pathY - grid.y) * blend;

            tile.style.left = `${x}px`;
            tile.style.top = `${y}px`;
            tile.style.zIndex = String(i === featuredIndex ? 1000 : 100 + i);
        });
    }

    function onScroll() {
        const now = performance.now();
        const currentScroll = window.scrollY;
        const elapsed = Math.max(now - lastScrollTime, 1);
        scrollSpeed = Math.abs(currentScroll - lastScroll) / elapsed * 1000;
        targetStackFactor = Math.min(scrollSpeed / 2600, 0.85);
        lastScroll = currentScroll;
        lastScrollTime = now;

        document.body.classList.add("is-scrolling");
        if (!framePending) {
            framePending = true;
            requestAnimationFrame(() => {
                showMovingBand();
                framePending = false;
            });
        }

        clearTimeout(settleTimer);
        settleTimer = setTimeout(() => {
            showGrid();
            document.body.classList.remove("is-scrolling");
            scrollSpeed = 0;
            stackFactor = 0;
            targetStackFactor = 0;
            anchorScroll = window.scrollY;
            lastScroll = window.scrollY;
            lastScrollTime = performance.now();
        }, 180);
    }

    createFrames();
    showGrid();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", () => {
        anchorScroll = window.scrollY;
        showGrid();
    });
}
