/* Simulation animee du trafic. Tout l'affichage depend d'un seul temps `t`,
   ce qui permet de reculer, d'avancer et de filmer la scene image par image. */
(() => {
  const KIND = {
    http: { color: '#176783', name: 'HTTP' },
    dapr: { color: '#5146b8', name: 'Dapr, chiffré en mTLS entre les pods' },
    event: { color: '#b96b00', name: 'Événement' },
    ws: { color: '#1f7a4d', name: 'WebSocket' },
    fail: { color: '#ae1831', name: 'Échec' },
  };

  const NODES = {
    web: { x: 105, y: 300, w: 160, t: 'Navigateur', s: 'Interface Next.js' },
    gw: { x: 345, y: 300, w: 150, t: 'Passerelle', s: 'Nginx' },
    auth: { x: 610, y: 105, w: 180, t: 'auth-service', s: 'Comptes et jetons' },
    core: { x: 610, y: 285, w: 200, t: 'core-service', s: 'Logique RH' },
    sc: { x: 610, y: 353, w: 200, h: 40, t: 'Sidecar Dapr', side: true },
    sa: { x: 610, y: 497, w: 200, h: 40, t: 'Sidecar Dapr', side: true },
    ai: { x: 610, y: 565, w: 200, t: 'ai-agent-service', s: 'CV et entretiens' },
    redis: { x: 870, y: 425, w: 184, t: 'Redis', s: 'Cache, état, événements' },
    mongo: { x: 1125, y: 105, w: 160, t: 'MongoDB', s: 'Données' },
    cloud: { x: 1125, y: 285, w: 160, t: 'Cloudinary', s: 'Fichiers', ext: true },
    groq: { x: 1125, y: 565, w: 160, t: 'Groq', s: 'Modèle de langage', ext: true },
    load: { x: 440, y: 440, w: 170, t: '40 clients', s: 'Test de charge', only: 'load' },
  };

  const LINES = {
    'web-gw': [[105, 300], [345, 300]],
    'gw-auth': [[345, 300], [345, 105], [610, 105]],
    'gw-core': [[345, 300], [610, 300]],
    'gw-ai': [[345, 300], [345, 565], [610, 565]],
    'auth-mongo': [[610, 105], [1125, 105]],
    'core-mongo': [[610, 272], [985, 272], [985, 120], [1125, 120]],
    'core-cloud': [[610, 288], [1125, 288]],
    'core-redis': [[610, 306], [755, 306], [755, 425], [870, 425]],
    'core-sc': [[610, 285], [610, 353]],
    'sc-sa': [[610, 353], [610, 497]],
    'sa-ai': [[610, 497], [610, 565]],
    'sc-redis': [[610, 353], [870, 353], [870, 425]],
    'sa-redis': [[610, 497], [870, 497], [870, 425]],
    'ai-groq': [[610, 565], [1125, 565]],
    'ai-cloud': [[610, 552], [1010, 552], [1010, 304], [1125, 304]],
    'load-core': [[440, 440], [440, 320], [610, 320]],
  };

  const REF = {
    login: ['Authentification', 'login'], verify: ['Authentification', 'verifyToken'],
    stats: ['Recrutement', 'getRecruitmentStats'], apply: ['Recrutement', 'applyForJob'],
    cv: ['Interne', 'analyzeCv'], ws: ['Entretien IA', 'interviewSocket'],
    event: ['Interne', 'onInterviewCompleted'], metrics: ['Supervision', 'getMetrics'],
  };

  // Une etape : chemin parcouru, forme du message, etiquette, titre, contenu, explication, options.
  const m = (path, kind, tag, title, body, note, o = {}) => ({ path: path.split(' '), kind, tag, title, body, note, ...o });
  const guard = () => [
    m('gw auth', 'http', 'GET verify-token', 'La passerelle fait vérifier le jeton', 'GET /api/verify-token\nAuthorization: Bearer <jeton>', "Nginx suspend la requête et interroge auth-service avec `auth_request`.", { ref: 'verify' }),
    m('auth gw', 'http', '200', 'Le jeton est valide', '200 OK\nX-User-Role: ADMIN', "Sans réponse 200, la requête s'arrêterait ici avec une erreur 401.", { ref: 'verify' }),
  ];

  const SCENARIOS = [
    { id: 'login', name: 'Connexion', about: 'Obtenir un jeton', steps: [
      m('web gw auth', 'http', 'POST login', "L'utilisateur envoie ses identifiants", 'POST /api/login\n{ "email": "admin@example.com",\n  "password": "••••••••" }', "La route est limitée à 20 tentatives par quart d'heure et par adresse IP.", { ref: 'login' }),
      m('auth mongo', 'http', 'Recherche', 'Le service cherche le compte', 'users.findOne({ email })', "Seule l'empreinte bcrypt du mot de passe est enregistrée."),
      m('mongo auth', 'http', 'Compte', 'Le mot de passe est comparé à son empreinte', '{ role: "ADMIN", password: "$2b$10$…" }', "Une adresse inconnue et un mauvais mot de passe donnent la même réponse."),
      m('auth gw web', 'http', '200', 'Le jeton est renvoyé', '200 OK\n{ "token": "<JWT, 6 heures>",\n  "user": { … } }', "Le navigateur joindra ce jeton à chaque appel suivant.", { ref: 'login' }),
    ] },
    { id: 'cache', name: 'Tableau de bord', about: 'Deux lectures, un seul calcul', steps: [
      m('web gw', 'http', 'GET stats', 'Le tableau de bord demande les statistiques', 'GET /api/v1/recruitment/stats\nAuthorization: Bearer <jeton>', "Toute route de Core passe d'abord par la vérification du jeton.", { ref: 'stats' }),
      ...guard(),
      m('gw core', 'http', 'GET stats', 'Core vérifie à nouveau le jeton', 'GET /api/v1/recruitment/stats', "Core contrôle lui-même la signature : il ne se fie pas aux en-têtes `X-User-*`, qu'un appelant pourrait inventer.", { ref: 'stats' }),
      m('core redis', 'http', 'GET cache', "Le résultat est-il déjà en cache ?", 'GET cache:/api/v1/recruitment/stats\n(nil)', "Rien en cache : il faut faire le calcul."),
      m('core mongo', 'http', 'Agrégations', 'Core calcule les statistiques', 'candidates.aggregate([ … ])', "Cinq requêtes sont lancées en parallèle."),
      m('mongo core redis', 'http', 'SET 30 s', 'Le résultat est gardé 30 secondes', 'SET cache:/api/v1/recruitment/stats EX 30', "Si Redis est indisponible, Core répond quand même, sans cache.", { end: { cache: true } }),
      m('core gw web', 'http', '200 MISS', 'Première réponse', '200 OK\nX-Cache: MISS', "La réponse a été calculée.", { ref: 'stats' }),
      m('web gw core', 'http', 'GET stats', 'La même page est rechargée', 'GET /api/v1/recruitment/stats', "Le jeton est encore vérifié ; cette étape n'est pas remontrée.", { ref: 'stats' }),
      m('core redis core', 'http', 'Trouvé', 'Cette fois, le cache répond', 'GET cache:/api/v1/recruitment/stats\n{ "success": true, … }', "MongoDB n'est pas sollicité."),
      m('core gw web', 'http', '200 HIT', 'Seconde réponse', '200 OK\nX-Cache: HIT', "Toutes les répliques de Core partagent ce cache.", { ref: 'stats' }),
    ] },
    { id: 'cv', name: "Analyse d'un CV", about: "Appel de l'IA par Dapr", steps: [
      m('web gw', 'http', 'POST apply', 'Une candidature est déposée', 'POST /api/v1/recruitment/apply\nmultipart/form-data\n  jobId, firstName, lastName, email, cv', "Le fichier peut peser jusqu'à 10 Mo.", { ref: 'apply' }),
      ...guard(),
      m('gw core cloud', 'http', 'Fichier', 'Core enregistre le CV', 'upload → https://res.cloudinary.com/…', "Le fichier est stocké hors du cluster ; la base ne garde que son adresse.", { ref: 'apply' }),
      m('core mongo', 'http', 'Candidat', 'Le candidat est créé', '{ status: "NEW",\n  cvAnalysis: { status: "PENDING" } }', "L'analyse n'a pas encore commencé."),
      m('core gw web', 'http', '201', "La réponse part sans attendre l'IA", '201 Created\n{ "candidateId": "…", "status": "NEW" }', "La suite se déroule en arrière-plan.", { ref: 'apply' }),
      m('core sc', 'dapr', 'invoke', 'Core s\'adresse à son sidecar', 'POST localhost:3500/v1.0/invoke/\n  ai-agent-service/method/ai/analyze-cv', "Core désigne le service par son nom. Dapr trouve une réplique disponible.", { ref: 'cv' }),
      m('sc sa', 'dapr', 'mTLS', "L'appel est chiffré et contrôlé", 'appId: core-service\nPOST /ai/analyze-cv → autorisé', "Seul Core peut appeler cette route. Tout autre appel par Dapr reçoit une erreur 403.", { ref: 'cv' }),
      m('sa ai', 'dapr', 'POST analyze-cv', "Le service IA reçoit la demande", '{ "cvUrl": "…", "requiredSkills": [ … ],\n  "type": "EMBAUCHE" }', "Un jeton interne est aussi vérifié.", { ref: 'cv' }),
      m('ai cloud ai', 'http', 'PDF', 'Il télécharge le CV', 'GET https://res.cloudinary.com/…', "Le texte est extrait du PDF."),
      m('ai groq ai', 'http', 'Analyse', 'Le modèle de langage compare le CV à l\'offre', 'openai/gpt-oss-120b', "C'est l'étape la plus longue."),
      m('ai sa sc core', 'dapr', '200', 'Le résultat revient à Core', '200 OK\n{ "score": 90,\n  "recommendation": "HIGHLY_QUALIFIED" }', "Mesuré sur le cluster : environ 2 secondes pour l'appel complet.", { ref: 'cv' }),
      m('core mongo', 'http', 'Score 90', 'Le score est enregistré', '{ status: "CV_SCORED",\n  cvAnalysis: { matchingScore: 90 } }', "Le candidat peut maintenant être invité à un entretien."),
    ] },
    { id: 'interview', name: 'Entretien IA', about: "Du WebSocket à l'événement", steps: [
      m('web gw ai', 'ws', 'Connexion', 'Le candidat ouvre son lien', 'GET /ai/interview/<jeton>\nUpgrade: websocket', "Le lien est signé, valable 48 heures et utilisable une seule fois. Aucun compte n'est nécessaire.", { ref: 'ws' }),
      m('ai sa redis', 'dapr', 'Lien utilisé', 'Le lien est marqué comme utilisé', 'POST localhost:3500/v1.0/state/hr-state\nconcurrency: first-write', "Mesuré : sur 40 demandes simultanées réparties sur 2 répliques, une seule a été acceptée.", { end: { link: true } }),
      m('ai gw web', 'ws', 'question', "L'agent pose la première question", '{ "type": "question",\n  "questionNumber": 1, "question": "…" }', "La question s'appuie sur le CV et sur le poste.", { ref: 'ws' }),
      m('web gw ai', 'ws', 'answer', 'Le candidat répond', '{ "answer": "J\'ai migré trois services…" }', "Une réponse peut être écrite ou vocale.", { ref: 'ws' }),
      m('ai groq ai', 'http', 'Suite', 'Le modèle prépare la question suivante', 'openai/gpt-oss-120b', "Ces trois étapes se répètent. Le test comptait 7 réponses."),
      m('ai gw web', 'ws', 'completed', "L'entretien se termine", '{ "type": "completed",\n  "synthesis": { … } }', "Le candidat voit la synthèse.", { ref: 'ws' }),
      m('ai sa redis', 'event', 'interview.completed', "Le rapport est publié", 'publish hr-pubsub / interview.completed\n{ "score": 71, "recommendation": "RECOMMENDED" }', "Le service IA ne s'adresse pas à Core : il publie un événement.", { end: { queue: 1 }, ref: 'event' }),
      m('redis sc core', 'event', 'Livraison', 'Dapr livre le rapport à Core', 'POST /dapr/events/interview-completed\ndapr-api-token: ••••', "La passerelle n'expose pas cette route.", { end: { queue: 0 }, ref: 'event' }),
      m('core redis core', 'http', 'Déjà vu ?', "Core écarte les doublons", 'GET event:processed:<id>\n(nil)', "Un événement peut arriver deux fois. Son identifiant est gardé 24 heures."),
      m('core mongo', 'http', 'Score 73', 'Le score final est calculé', '10 % × 90 + 90 % × 71 = 73', "10 % pour le CV, 90 % pour l'entretien."),
    ] },
    { id: 'breaker', name: "Panne de l'IA", about: 'Reprises et disjoncteur', steps: [
      m('core sc', 'dapr', 'invoke', 'Core demande une analyse', 'POST …/method/ai/analyze-cv', "Le service IA va échouer à chaque appel.", { start: { ai: 'fail' }, ref: 'cv' }),
      m('sc sa ai', 'dapr', 'Essai 1', 'Premier essai', 'POST /ai/analyze-cv', "Les règles de reprise sont dans le sidecar, pas dans le code.", { ref: 'cv' }),
      m('ai sa sc', 'fail', '500', "L'IA répond par une erreur", '500 Internal Server Error', "Dapr retente les erreurs 5xx et 429.", { end: { fails: 1 }, ref: 'cv' }),
      m('sc sa ai sa sc', 'fail', 'Essai 2', 'Deuxième essai', 'POST /ai/analyze-cv → 500', "Les attentes s'allongent entre les essais.", { end: { fails: 2 } }),
      m('sc sa ai sa sc', 'fail', 'Essai 3', 'Troisième essai', 'POST /ai/analyze-cv → 500', "Core attend toujours une seule réponse.", { end: { fails: 3 } }),
      m('sc sa ai sa sc', 'fail', 'Essai 4', 'Quatrième et dernier essai', 'POST /ai/analyze-cv → 500', "Un appel initial et trois reprises.", { end: { fails: 4 } }),
      m('sc core', 'fail', '500', "Core reçoit l'échec", '500 après 2,9 s (mesuré)', "Le candidat garde un état `FAILED` au lieu de rester bloqué."),
      m('core sc sa ai sa sc', 'fail', '5e échec', "Un nouvel appel échoue : le disjoncteur s'ouvre", 'trip: consecutiveFailures >= 5', "Cinq échecs de suite : inutile d'insister.", { end: { fails: 5, breaker: 'open' } }),
      m('core sc core', 'fail', 'Refus immédiat', "Les appels suivants n'atteignent plus l'IA", 'circuit breaker is open\n3 à 6 ms (mesuré)', "Le service en difficulté n'est plus sollicité et Core n'attend plus.", {}),
      m('core sc sa ai', 'dapr', 'Essai', "Après 30 secondes, un appel d'essai passe", 'POST /ai/analyze-cv', "L'IA est de nouveau disponible.", { start: { ai: 'ok', breaker: 'half' }, ref: 'cv' }),
      m('ai sa sc core', 'dapr', '200', 'Le disjoncteur se referme', '200 OK (32 s plus tard dans le test)', "Le trafic reprend normalement.", { end: { breaker: 'closed', fails: 0 }, ref: 'cv' }),
    ] },
    { id: 'down', name: 'Core arrêté', about: "L'événement attend", steps: [
      m('web gw ai', 'ws', 'answer', "Un entretien se termine", '{ "answer": "…" }', "Pendant ce temps, Core n'a plus aucune réplique.", { start: { core: 'down', replicas: 0 }, ref: 'ws' }),
      m('ai sa redis', 'event', 'interview.completed', 'Le rapport est publié quand même', 'publish hr-pubsub / interview.completed', "Le service IA n'a pas besoin que Core soit disponible.", { end: { queue: 1 }, ref: 'event' }),
      m('redis', 'event', 'En attente', "L'événement est conservé", 'Redis Streams : 1 message en attente', "Avec l'ancien webhook, le rapport aurait été perdu ici.", { dur: 2600, ref: 'event' }),
      m('core', 'http', 'Démarrage', 'Core redémarre', 'kubectl scale deploy/core-service --replicas=2', "Son sidecar se réabonne au sujet.", { dur: 2200, end: { core: 'ok', replicas: 2 } }),
      m('redis sc core', 'event', 'Livraison', "L'événement est livré", 'POST /dapr/events/interview-completed', "Dapr présente le message dès que Core est prêt.", { end: { queue: 0 }, ref: 'event' }),
      m('core mongo', 'http', 'Rapport', "Le rapport est enregistré", '{ status: "INTERVIEW_COMPLETED" }', "Aucune donnée perdue. Ce comportement a été vérifié sur le cluster."),
    ] },
    { id: 'load', name: 'Montée en charge', about: 'De 2 à 5 répliques', steps: [
      m('load core', 'http', '', "40 clients sollicitent Core pendant 75 secondes", 'GET /metrics, en continu', "L'autoscaler compare l'usage du CPU à sa cible de 70 %.", { dur: 17000, swarm: true, ref: 'metrics' }),
    ] },
  ];

  // Mesures relevees pendant le test de charge (secondes, CPU en % de la demande, repliques).
  const HPA = [[0, 8, 2], [12, 8, 2], [24, 238, 2], [36, 337, 4], [48, 337, 4], [60, 340, 5], [72, 262, 5], [84, 167, 5], [96, 69, 5]];

  const BASE = { core: 'ok', ai: 'ok', replicas: 2, queue: 0, fails: 0, breaker: 'closed', cache: false, link: false };
  const HOLD = 900;
  const $ = (id) => document.getElementById(id);
  const svg = $('map');
  const NS = 'http://www.w3.org/2000/svg';
  const el = (name, attrs, parent = svg, text) => {
    const node = document.createElementNS(NS, name);
    for (const key in attrs) node.setAttribute(key, attrs[key]);
    if (text !== undefined) node.textContent = text;
    parent.appendChild(node);
    return node;
  };
  const esc = (s) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  const code = (s) => esc(s).replace(/`([^`]+)`/g, '<code>$1</code>');

  const line = (a, b) => LINES[`${a}-${b}`] || [...LINES[`${b}-${a}`]].reverse();
  const polyline = (path) => {
    if (path.length === 1) return [[NODES[path[0]].x, NODES[path[0]].y]];
    return path.slice(1).flatMap((node, i) => line(path[i], node));
  };
  const lengths = (pts) => pts.slice(1).map((p, i) => Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]));
  const along = (pts, ratio) => {
    const seg = lengths(pts);
    let left = seg.reduce((a, b) => a + b, 0) * ratio;
    for (let i = 0; i < seg.length; i++) {
      if (left <= seg[i] && seg[i] > 0) {
        const k = left / seg[i];
        return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * k, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * k];
      }
      left -= seg[i];
    }
    return pts[pts.length - 1];
  };
  const ease = (x) => (x < .5 ? 2 * x * x : 1 - ((-2 * x + 2) ** 2) / 2);
  const travel = (step) => step.dur || Math.min(3200, 700 + lengths(polyline(step.path)).reduce((a, b) => a + b, 0) * 2);

  // ---------- Plan fixe ----------
  el('text', { x: 440, y: 40, fill: '#55646b', 'font-size': 14, 'font-weight': 600 }, svg, 'Cluster Kubernetes');
  el('rect', { x: 245, y: 52, width: 730, height: 580, rx: 18, fill: '#f4f8f9', stroke: '#c9d7dc', 'stroke-width': 2 }, svg).parentNode.insertBefore(svg.lastChild, svg.firstChild);
  svg.children[1].setAttribute('x', 247);
  for (const key in LINES) {
    if (key === 'load-core') continue;
    el('polyline', { points: LINES[key].join(' '), fill: 'none', stroke: '#c9d7dc', 'stroke-width': 7, 'stroke-linejoin': 'round' });
  }
  const loadLine = el('polyline', { points: LINES['load-core'].join(' '), fill: 'none', stroke: '#c9d7dc', 'stroke-width': 7, 'stroke-linejoin': 'round' });
  const active = el('polyline', { fill: 'none', 'stroke-width': 7, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' });
  const under = el('g', {});
  for (const y of [246, 470]) el('rect', { x: 498, y, width: 224, height: y === 246 ? 137 : 134, rx: 14, fill: 'none', stroke: '#8fa5ad', 'stroke-width': 1.5, 'stroke-dasharray': '6 5' });

  const views = {};
  for (const id in NODES) {
    const n = NODES[id];
    const h = n.h || 58;
    const g = el('g', {});
    const box = el('rect', { x: n.x - n.w / 2, y: n.y - h / 2, width: n.w, height: h, rx: n.side ? 5 : 10, fill: n.side ? '#eeecfa' : '#fff', stroke: n.side ? '#5146b8' : n.ext ? '#8fa5ad' : '#176783', 'stroke-width': 2.5 }, g);
    el('text', { x: n.x, y: n.y + (n.s ? -4 : 5), 'text-anchor': 'middle', 'font-size': n.side ? 13.5 : 16, 'font-weight': 700, fill: '#272727' }, g, n.t);
    const sub = n.s && el('text', { x: n.x, y: n.y + 16, 'text-anchor': 'middle', 'font-size': 12.5, 'font-weight': 500, fill: '#55646b' }, g, n.s);
    views[id] = { g, box, sub, stroke: box.getAttribute('stroke') };
  }
  const pods = el('g', {});
  const badges = el('g', {});
  const over = el('g', {});

  const shape = (kind, x, y, r, parent) => {
    const fill = KIND[kind].color;
    const ring = { fill, stroke: '#fff', 'stroke-width': 2.5 };
    if (kind === 'dapr') return el('rect', { x: x - r, y: y - r, width: 2 * r, height: 2 * r, rx: 2, ...ring }, parent);
    if (kind === 'event') return el('polygon', { points: `${x},${y - r * 1.4} ${x + r * 1.4},${y} ${x},${y + r * 1.4} ${x - r * 1.4},${y}`, ...ring }, parent);
    if (kind === 'ws') return el('rect', { x: x - r * 1.6, y: y - r * .8, width: r * 3.2, height: r * 1.6, rx: r * .8, ...ring }, parent);
    if (kind === 'fail') return el('path', { d: `M${x - r} ${y - r}L${x + r} ${y + r}M${x + r} ${y - r}L${x - r} ${y + r}`, stroke: fill, 'stroke-width': 7, 'stroke-linecap': 'round' }, parent);
    return el('circle', { cx: x, cy: y, r, ...ring }, parent);
  };
  const badge = (x, y, text, color) => {
    const w = text.length * 7.4 + 20;
    el('rect', { x: x - w / 2, y: y - 12, width: w, height: 24, rx: 12, fill: color }, badges);
    el('text', { x, y: y + 4.5, 'text-anchor': 'middle', 'font-size': 12.5, 'font-weight': 700, fill: '#fff' }, badges, text);
  };

  $('legend').innerHTML = Object.keys(KIND).map((k) => `<span><svg width="30" height="20" viewBox="0 0 30 20" data-kind="${k}" aria-hidden="true"></svg>${KIND[k].name}</span>`).join('');
  document.querySelectorAll('[data-kind]').forEach((s) => shape(s.dataset.kind, 15, 10, 6, s));

  // ---------- Lecture ----------
  let scenario; let starts; let total; let t = 0; let playing = false; let speed = 1; let last = 0; let shown = -1;
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const load = (id) => {
    scenario = SCENARIOS.find((s) => s.id === id);
    let at = 0;
    starts = scenario.steps.map((s) => { const x = at; at += travel(s) + HOLD; return x; });
    total = at;
    shown = -1;
    document.querySelectorAll('#scenarios button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.id === id));
    $('steps').innerHTML = scenario.steps.length > 1 ? scenario.steps.map((s, i) => `<li><button type="button" data-step="${i}">${esc(s.title)}</button></li>`).join('') : '';
    $('steps').hidden = scenario.steps.length < 2;
    seek(0);
  };

  const stepAt = (time) => { let i = starts.length - 1; while (i > 0 && starts[i] > time) i--; return i; };

  const panel = (i) => {
    const s = scenario.steps[i];
    const from = NODES[s.path[0]].t; const to = NODES[s.path[s.path.length - 1]].t;
    const route = s.path.length === 1 || from === to ? from : `${from} vers ${to}`;
    const ref = s.ref && `reference.html#/${encodeURIComponent(REF[s.ref][0])}/${REF[s.ref][1]}`;
    $('now').innerHTML = `<h2>${esc(s.title)}</h2><p class="route">${esc(route)}</p><pre>${esc(s.body)}</pre><p>${code(s.note)}</p><div id="live"></div>${ref ? `<p><a href="${ref}">Ouvrir cette route dans la référence</a></p>` : ''}`;
    document.querySelectorAll('#steps button').forEach((b, k) => {
      b.className = k < i ? 'done' : '';
      if (k === i) {
        b.setAttribute('aria-current', 'step');
        const list = $('steps');
        list.scrollTop = Math.max(0, b.offsetTop - list.offsetTop - 120);
      } else b.removeAttribute('aria-current');
    });
  };

  const chart = (sec, cpu, replicas) => {
    const X = (s) => 34 + s * 2.55; const Y = (c) => 128 - c * .33;
    const past = HPA.filter((p) => p[0] <= sec).concat([[sec, cpu]]);
    $('live').innerHTML = `<svg viewBox="0 0 290 150" width="100%" role="img" aria-label="Usage du CPU">
      <path d="M34 ${Y(0)}H282" stroke="#8fa5ad"/><path d="M34 ${Y(70)}H282" stroke="#ae1831" stroke-dasharray="5 4"/>
      <text x="280" y="${Y(70) - 5}" text-anchor="end" font-size="11" fill="#ae1831">cible 70 %</text>
      <text x="30" y="${Y(300) + 4}" text-anchor="end" font-size="11" fill="#55646b">300</text><text x="30" y="${Y(0) + 4}" text-anchor="end" font-size="11" fill="#55646b">0</text>
      <text x="34" y="145" font-size="11" fill="#55646b">0 s</text><text x="280" y="145" text-anchor="end" font-size="11" fill="#55646b">96 s</text>
      <polyline points="${past.map((p) => `${X(p[0])},${Y(p[1])}`).join(' ')}" fill="none" stroke="#176783" stroke-width="3"/></svg>
      <p><b>${Math.round(cpu)} % du CPU demandé, ${replicas} répliques</b> après ${Math.round(sec)} s</p>`;
  };

  function seek(time) {
    t = Math.max(0, Math.min(total, time));
    const i = stepAt(t);
    const step = scenario.steps[i];
    const d = travel(step);
    const p = Math.min(1, (t - starts[i]) / d);
    const state = { ...BASE };
    scenario.steps.forEach((s, k) => {
      if (k <= i) Object.assign(state, s.start);
      if (k < i || (k === i && p >= 1)) Object.assign(state, s.end);
    });
    if (i !== shown) { panel(i); shown = i; }

    for (const g of [under, over, badges, pods]) g.replaceChildren();
    const isLoad = !!step.swarm;
    views.load.g.style.display = isLoad ? '' : 'none';
    loadLine.style.display = isLoad ? '' : 'none';

    const pts = polyline(step.path);
    const color = KIND[step.kind].color;
    active.setAttribute('points', pts.join(' '));
    active.setAttribute('stroke', color);
    active.setAttribute('opacity', isLoad ? .25 : .4);

    if (isLoad) {
      const sec = p * 96;
      let k = HPA.length - 1; while (HPA[k][0] > sec) k--;
      const a = HPA[k]; const b = HPA[Math.min(k + 1, HPA.length - 1)];
      const cpu = b === a ? a[1] : a[1] + (b[1] - a[1]) * ((sec - a[0]) / (b[0] - a[0]));
      state.replicas = a[2];
      chart(sec, cpu, a[2]);
      if (sec > 8 && sec < 83) {
        for (let n = 0; n < 26; n++) {
          const r = ((t / 900) + n / 26) % 1;
          const [x, y] = along(pts, r);
          shape('http', x + Math.sin(n * 9.7) * 6, y + Math.cos(n * 5.3) * 6, 4.5, under);
        }
      }
    } else if (step.path.length > 1) {
      const [x, y] = along(pts, calm ? 1 : ease(p));
      if (p < 1 && !calm) {
        shape(step.kind, x, y, 9, over);
        const w = step.tag.length * 7.6 + 18;
        const flip = y < 90 ? 34 : -34;
        el('rect', { x: x - w / 2, y: y + flip - 13, width: w, height: 26, rx: 5, fill: color }, over);
        el('text', { x, y: y + flip + 5, 'text-anchor': 'middle', 'font-size': 13, 'font-weight': 700, fill: '#fff' }, over, step.tag);
      }
    }

    const target = step.path[step.path.length - 1];
    for (const id in views) {
      const v = views[id];
      const down = (id === 'core' || id === 'sc') && state.core === 'down';
      const broken = id === 'ai' && state.ai === 'fail';
      const hit = id === target && p >= 1;
      v.g.querySelectorAll('text').forEach((x) => x.setAttribute('opacity', down ? .4 : 1));
      v.box.setAttribute('stroke-dasharray', down ? '7 6' : 'none');
      v.box.setAttribute('stroke', broken ? '#ae1831' : down ? '#8fa5ad' : hit ? color : v.stroke);
      v.box.setAttribute('stroke-width', hit || broken ? 5 : 2.5);
    }
    for (const [id, count] of [['core', state.replicas], ['ai', 2]]) {
      const y = id === 'core' ? 236 : 616;
      for (let k = 0; k < count; k++) el('rect', { x: 500 + k * 22, y: y - 7, width: 18, height: 14, rx: 3, fill: '#176783' }, pods);
      el('text', { x: 724, y: y + 5, 'text-anchor': 'end', 'font-size': 12.5, 'font-weight': 600, fill: count ? '#55646b' : '#ae1831' }, pods, count ? `${count} répliques` : 'arrêté');
    }
    if (state.queue) badge(870, 470, 'Événement en attente', '#b96b00');
    if (state.cache) badge(870, 470, 'Statistiques en cache', '#176783');
    if (state.link && !state.queue) badge(870, 470, 'Lien déjà utilisé', '#5146b8');
    if (state.breaker === 'open') badge(610, 425, 'Disjoncteur ouvert', '#ae1831');
    else if (state.breaker === 'half') badge(610, 425, "Appel d'essai", '#b96b00');
    else if (state.fails) badge(610, 425, `${state.fails} échec${state.fails > 1 ? 's' : ''} de suite`, '#ae1831');

    $('scrub').value = (t / total) * 1000;
  }

  const setPlaying = (on) => { playing = on; $('play').textContent = on ? 'Pause' : t >= total ? 'Rejouer' : 'Lecture'; last = performance.now(); if (on) requestAnimationFrame(frame); };
  function frame(now) {
    if (!playing) return;
    const dt = Math.min(100, now - last); last = now;
    seek(t + dt * speed);
    if (t >= total) setPlaying(false); else requestAnimationFrame(frame);
  }
  const jump = (i) => { setPlaying(false); const k = Math.max(0, Math.min(starts.length - 1, i)); seek(calm ? starts[k] + travel(scenario.steps[k]) : starts[k]); };

  $('scenarios').innerHTML = SCENARIOS.map((s) => `<button type="button" data-id="${s.id}"><b>${esc(s.name)}</b>${esc(s.about)}</button>`).join('');
  $('scenarios').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    load(b.dataset.id); window.history.replaceState(null, '', `#${b.dataset.id}`); setPlaying(!calm);
  });
  $('steps').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { jump(+b.dataset.step); if (!calm) setPlaying(true); } });
  $('play').addEventListener('click', () => { if (t >= total) seek(0); setPlaying(!playing); });
  $('prev').addEventListener('click', () => jump(stepAt(t) - 1));
  $('next').addEventListener('click', () => jump(stepAt(t) + 1));
  $('scrub').addEventListener('input', (e) => { setPlaying(false); seek((e.target.value / 1000) * total); $('play').textContent = 'Lecture'; });
  $('speed').addEventListener('change', (e) => { speed = +e.target.value; });

  const wanted = window.location.hash.slice(1);
  load(SCENARIOS.some((s) => s.id === wanted) ? wanted : 'cv');
  if (!calm) setPlaying(true);
  window.traffic = { load, seek, pause: () => setPlaying(false), duration: () => total, starts: () => starts, ids: SCENARIOS.map((s) => s.id) };
})();
