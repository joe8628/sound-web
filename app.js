const panel = document.getElementById('panel');
const panelName = document.getElementById('panel-name');
const panelType = document.getElementById('panel-type');
const panelDesc = document.getElementById('panel-description');
const panelLinks = document.getElementById('panel-links');
const panelClose = document.getElementById('panel-close');

let selectedNode = null;

const DECADES = [1950, 1960, 1970, 1980, 1990, 2000, 2010];

const DECADE_OF = {
  'blues': 1950, 'gospel': 1950, 'country': 1950, 'folk': 1950, 'rock': 1950,
  'rnb': 1960, 'funk': 1960, 'pop': 1960,
  'disco': 1970, 'punk': 1970, 'new-wave': 1970, 'metal': 1970, 'hiphop': 1970,
  'alt-rock': 1980, 'electronic': 1980,
  'delta-blues': 1950, 'chicago-blues': 1950, 'electric-blues': 1950,
  'soul-gospel': 1950, 'rockabilly': 1950,
  'country-rock': 1960, 'folk-rock': 1960, 'blues-rock': 1960, 'psychedelic-rock': 1960,
  'singer-songwriter': 1970, 'p-funk': 1970, 'post-punk': 1970, 'heavy-metal': 1970, 'outlaw-country': 1970,
  'hardcore-punk': 1980, 'hi-nrg': 1980, 'dance-pop': 1980, 'post-disco': 1980,
  'synth-pop': 1980, 'gothic-rock': 1980, 'new-romantics': 1980,
  'thrash-metal': 1980, 'house': 1980, 'techno': 1980, 'indie-rock': 1980, 'west-coast-rap': 1980,
  'grunge': 1990, 'shoegaze': 1990, 'britpop': 1990, 'ska-punk': 1990,
  'funk-rock': 1990, 'alt-hiphop': 1990, 'east-coast-rap': 1990,
  'neo-soul': 1990, 'indie-pop': 1990, 'indie-electronic': 1990,
  'alternative-metal': 1990, 'contemporary-gospel': 1990,
  'contemporary-rnb': 2000, 'electropop': 2000,
  'alt-rnb': 2010, 'alt-pop': 2010,
  'arctic-monkeys': 2000, 'vampire-weekend': 2000, 'tame-impala': 2000, 'lcd-soundsystem': 2000,
  'kendrick-lamar': 2010, 'tyler-the-creator': 2010, 'frank-ocean': 2010,
  'the-weeknd': 2010, 'billie-eilish': 2010, 'lorde': 2010
};

const nodeRadius = d => d.type === 'genre' ? 28 : d.type === 'subgenre' ? 14 : 9;

// Effective radius used for spacing (includes label height below non-genre nodes)
const effR = n => n.type === 'genre' ? 38 : n.type === 'subgenre' ? 34 : 26;

fetch('data.json')
  .then(r => r.json())
  .then(({ nodes, edges }) => {
    const W = Math.max(window.innerWidth, 1100);
    const margin = { top: 85, right: 50, bottom: 50, left: 50 };
    const colWidth = (W - margin.left - margin.right) / DECADES.length;
    const colCenterX = n => margin.left + DECADES.indexOf(n.decade) * colWidth + colWidth / 2;

    nodes.forEach(n => { n.decade = DECADE_OF[n.id] ?? 1950; });
    const nodeMap = new Map(nodes.map(n => [n.id, n]));
    const byDecade = new Map(DECADES.map(d => [d, []]));
    nodes.forEach(n => byDecade.get(n.decade).push(n));

    // Compute minimum height: busiest column must fit with proper spacing
    const minContentH = Math.max(...DECADES.map(d => {
      const g = byDecade.get(d);
      return g.reduce((s, n) => s + effR(n) * 2, 0) + Math.max(0, g.length - 1) * 12;
    }));
    const H = Math.max(window.innerHeight, minContentH + margin.top + margin.bottom + 80);
    const availTop = margin.top + 40;
    const availBot = H - margin.bottom - 40;

    // Assign X positions (fixed for entire layout)
    nodes.forEach(n => { n.x = colCenterX(n); });

    // Build full neighbor map (all edges, both directions)
    const neighborMap = new Map(nodes.map(n => [n.id, []]));
    edges.forEach(e => {
      const src = nodeMap.get(e.source), tgt = nodeMap.get(e.target);
      if (src && tgt) {
        neighborMap.get(src.id).push(tgt);
        neighborMap.get(tgt.id).push(src);
      }
    });

    // ── Barycentric layout ─────────────────────────────────────
    // Pack a column's nodes around their target Y positions while
    // enforcing minimum spacing between adjacent nodes.
    function packColumn(group) {
      if (group.length === 0) return;
      group.sort((a, b) => a._ty - b._ty);

      // Forward pass: enforce minimum spacing downward
      group[0].y = Math.max(availTop + effR(group[0]), group[0]._ty);
      for (let i = 1; i < group.length; i++) {
        const minY = group[i - 1].y + effR(group[i - 1]) + effR(group[i]) + 12;
        group[i].y = Math.max(group[i]._ty, minY);
      }

      // If last node overflowed the bottom, slide everything up uniformly
      const last = group[group.length - 1];
      const overflow = last.y + effR(last) - availBot;
      if (overflow > 0) {
        group.forEach(n => { n.y -= overflow; });
        // Re-enforce minimum spacing from the top
        group[0].y = Math.max(availTop + effR(group[0]), group[0].y);
        for (let i = 1; i < group.length; i++) {
          const minY = group[i - 1].y + effR(group[i - 1]) + effR(group[i]) + 12;
          group[i].y = Math.max(group[i].y, minY);
        }
      }
    }

    // Initialise: equal vertical distribution in each column
    byDecade.forEach((group, dec) => {
      const n = group.length;
      group.forEach((node, i) => {
        node.y = availTop + (availBot - availTop) * (i + 0.5) / n;
      });
    });

    // 15 bidirectional barycentric passes
    // Each pass: for every node, target Y = average Y of ALL its neighbours.
    // This pulls connected nodes toward each other and makes cross-column
    // links as horizontal as possible.
    for (let pass = 0; pass < 15; pass++) {
      const sweep = pass % 2 === 0 ? DECADES : [...DECADES].reverse();
      sweep.forEach(dec => {
        const group = byDecade.get(dec);
        group.forEach(n => {
          const nbs = neighborMap.get(n.id);
          if (nbs.length === 0) {
            n._ty = n.y;
            return;
          }
          if (n.type === 'subgenre') {
            const sameDecadeGenres = nbs.filter(nb => nb.type === 'genre' && nb.decade === n.decade);
            if (sameDecadeGenres.length > 0) {
              n._ty = sameDecadeGenres.reduce((s, nb) => s + nb.y, 0) / sameDecadeGenres.length;
              return;
            }
          }
          n._ty = nbs.reduce((s, nb) => s + nb.y, 0) / nbs.length;
        });
        packColumn(group);
      });
    }

    // ── SVG setup ──────────────────────────────────────────────
    const svg = d3.select('#graph').attr('viewBox', `0 0 ${W} ${H}`);
    const container = svg.append('g');
    svg.call(d3.zoom().scaleExtent([0.2, 4]).on('zoom', e => container.attr('transform', e.transform)));

    // ── Decade columns ─────────────────────────────────────────
    const colLayer = container.append('g');
    colLayer.append('line')
      .attr('x1', margin.left).attr('y1', margin.top - 12)
      .attr('x2', W - margin.right).attr('y2', margin.top - 12)
      .attr('stroke', '#3c3330').attr('stroke-width', 1);

    DECADES.forEach((dec, i) => {
      const x = margin.left + i * colWidth;
      if (i % 2 === 0) {
        colLayer.append('rect')
          .attr('x', x).attr('y', 0).attr('width', colWidth).attr('height', H)
          .attr('fill', 'rgba(255,255,255,0.018)');
      }
      if (i > 0) {
        colLayer.append('line')
          .attr('x1', x).attr('y1', margin.top - 24).attr('x2', x).attr('y2', H)
          .attr('stroke', '#3c3330').attr('stroke-width', 1);
      }
      colLayer.append('text')
        .attr('x', x + colWidth / 2).attr('y', 52)
        .attr('class', 'decade-label').text(`${dec}s`);
    });

    // ── Edges (drawn once, static) ─────────────────────────────
    // Group edges by (source decade, target decade) to identify bundling opportunities
    function groupEdgesByColumn(edges) {
      const groups = new Map();
      edges.forEach(e => {
        const src = nodeMap.get(e.source), tgt = nodeMap.get(e.target);
        if (!src || !tgt) return;
        const key = `${src.decade}-${tgt.decade}`;
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(e);
      });
      return groups;
    }

    function edgePath(sx, sy, tx, ty, index, total) {
      const dx = tx - sx;
      const midY = (sy + ty) / 2;
      // For bundled cross-column edges, add vertical offset based on position in bundle
      let offsetY = 0;
      if (Math.abs(dx) >= 10 && total > 1) {
        const spread = Math.min(30, total * 4);
        offsetY = (index - (total - 1) / 2) * (spread / Math.max(1, total - 1));
      }
      const finalSy = sy + offsetY;
      const finalTy = ty + offsetY;
      if (Math.abs(dx) < 10) {
        const b = Math.abs(finalTy - finalSy) * 0.5;
        return `M${sx},${finalSy}C${sx+b},${finalSy},${tx+b},${finalTy},${tx},${finalTy}`;
      }
      return `M${sx},${finalSy}C${sx+dx*0.45},${finalSy},${tx-dx*0.45},${finalTy},${tx},${finalTy}`;
    }

    const groupedEdges = groupEdgesByColumn(edges);
    const flatEdgesWithIndex = [];
    groupedEdges.forEach((edgesInGroup) => {
      edgesInGroup.forEach((e, i) => {
        flatEdgesWithIndex.push({ ...e, _index: i, _total: edgesInGroup.length });
      });
    });

    const linkSel = container.append('g')
      .selectAll('path')
      .data(flatEdgesWithIndex)
      .join('path')
      .attr('fill', 'none')
      .attr('class', e => {
        const src = nodeMap.get(e.source), tgt = nodeMap.get(e.target);
        const isHier = src && tgt && (
          (src.type === 'genre' && tgt.type === 'subgenre') ||
          ((src.type === 'subgenre' || src.type === 'genre') && tgt.type === 'artist')
        );
        return isHier ? 'link' : 'link cross-link';
      })
      .attr('d', e => {
        const src = nodeMap.get(e.source), tgt = nodeMap.get(e.target);
        return src && tgt ? edgePath(src.x, src.y, tgt.x, tgt.y, e._index, e._total) : '';
      });

    // ── Nodes (drawn once, static) ─────────────────────────────
    const node = container.append('g')
      .selectAll('g')
      .data(nodes)
      .join('g')
      .attr('class', d => `node ${d.type}`)
      .attr('transform', d => `translate(${d.x},${d.y})`);

    node.append('circle').attr('r', nodeRadius);
    node.filter(d => d.type === 'genre').append('text').text(d => d.label);
    node.filter(d => d.type !== 'genre')
      .append('text').text(d => d.label)
      .attr('y', d => nodeRadius(d) + 10)
      .attr('class', 'node-label-below');

    // ── Interactions ───────────────────────────────────────────
    node.on('click', (e, d) => { e.stopPropagation(); openPanel(d); highlightNode(d); });
    node.on('mouseenter', (e, d) => { if (!selectedNode) highlightNode(d); })
        .on('mouseleave', () => { if (!selectedNode) clearHighlight(); });
    svg.on('click', () => { closePanel(); clearHighlight(); });

    // ── Panel ──────────────────────────────────────────────────
    function openPanel(d) {
      selectedNode = d;
      panelName.textContent = d.label;
      panelType.textContent = d.type;
      panelType.className = d.type;
      panelDesc.textContent = d.description;
      panelLinks.innerHTML = (d.links || [])
        .map(l => `<a href="${l.url}" target="_blank" rel="noopener">${l.label}</a>`)
        .join('');
      panel.classList.add('open');
    }
    function closePanel() { selectedNode = null; panel.classList.remove('open'); }
    panelClose.addEventListener('click', e => { e.stopPropagation(); closePanel(); clearHighlight(); });

    // ── Highlight ──────────────────────────────────────────────
    function highlightNode(d) {
      const conn = new Set([d.id]);
      edges.forEach(e => {
        if (e.source === d.id) conn.add(e.target);
        if (e.target === d.id) conn.add(e.source);
      });
      node.classed('dimmed', n => !conn.has(n.id))
          .classed('highlighted', n => conn.has(n.id) && n.id !== d.id)
          .classed('selected', n => n.id === d.id);
      linkSel.classed('dimmed', e => e.source !== d.id && e.target !== d.id);
    }
    function clearHighlight() {
      node.classed('dimmed', false).classed('highlighted', false).classed('selected', false);
      linkSel.classed('dimmed', false);
    }

    window.addEventListener('resize', () => {
      svg.attr('viewBox', `0 0 ${Math.max(window.innerWidth, 1100)} ${H}`);
    });
  });
