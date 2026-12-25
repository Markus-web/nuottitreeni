// Home: fills lesson statuses and the practice summary from this browser's progress.
import { PITCH_LESSONS, RHYTHM_LESSONS, UNLOCK_PCT } from "../content/catalog.js";
import { PIECES } from "../content/pieces.js";
import { aggregate, practiceSummary } from "../core/progress.js";
import { todayPlan } from "../core/plan.js";
import { getProgress } from "../core/store.js";
import { boot, el } from "./common.js";
import { renderPieceStatuses } from "./piece-status.js";

const ctx = await boot();
const { t, f, dict, paths } = ctx;

/** Today's practice: up to four short parts chosen from the progress (src/core/plan.js). */
function renderToday(agg) {
	const list = document.getElementById("today-list");
	if (!list || !("returning" in document.documentElement.dataset)) return;
	const plan = todayPlan(agg, { lessons: PITCH_LESSONS, pieces: PIECES, now: Date.now(), passPct: UNLOCK_PCT });
	const parts = {
		review: () => [t("home.todayReview"), t("home.todayReviewWhy"), paths.review, 2],
		lesson: (i) => [t("home.todayLesson", { title: dict.lessons[i.id].title }), t("home.todayLessonWhy"), paths.lesson[i.id], 4],
		phrases: (i) => [t("home.todayPhrases", { n: i.level }), t("home.todayPhrasesWhy"), `${paths.phrases}?level=${i.level}`, 3],
		piece: (i) => [t("home.todayPiece", { title: dict.piecesMeta[i.id].title }), t("home.todayPieceWhy"), paths.piece[i.id], 5],
	};
	list.replaceChildren(
		...plan.map((item) => {
			const [title, why, href, minutes] = parts[item.kind](item);
			return el(
				"li",
				{ dataset: { done: String(item.done) } },
				el("a", { href, text: title }),
				el("p", { text: why }),
				el("p", { className: "status", dataset: { done: String(item.done) }, text: item.done ? t("home.todayDone") : t("home.todayMinutes", { n: minutes }) }),
			);
		}),
	);
	document.getElementById("today-done").textContent = plan.every((i) => i.done) ? t("home.todayAllDone") : "";
}

function render() {
	const agg = aggregate(getProgress());
	// Only the next lesson to do gets a hint; later untouched lessons stay quiet.
	let suggested = false;
	for (const lesson of PITCH_LESSONS) {
		const node = document.querySelector(`[data-lesson="${lesson.id}"] [data-status]`);
		const best = agg.lessons[lesson.id]?.single?.best;
		if (!node) continue;
		node.dataset.done = String(best >= UNLOCK_PCT);
		if (best != null) node.textContent = best >= UNLOCK_PCT ? t("home.statusDone", { pct: f.percent(best) }) : t("home.statusBest", { pct: f.percent(best) });
		else if (!suggested) node.textContent = t("home.statusStart");
		else node.textContent = "";
		if (best == null || best < UNLOCK_PCT) suggested = true;
	}
	for (const r of RHYTHM_LESSONS) {
		const node = document.querySelector(`[data-rhythm="${r.id}"] [data-status]`);
		const best = agg.rhythm[r.id]?.[r.modes[0]]?.best;
		if (node && best != null) {
			node.dataset.done = String(best >= UNLOCK_PCT);
			node.textContent = t("home.statusBest", { pct: f.percent(best) });
		}
	}
	const p = practiceSummary(agg.practice, Date.now());
	const summary = document.getElementById("practice-summary");
	if (summary && (p.weekSec > 0 || Object.keys(agg.lessons).length))
		summary.textContent = t("home.practiceLine", { today: f.minutes(p.todaySec), week: f.minutes(p.weekSec), streak: p.streak });
	renderPieceStatuses(ctx);
	renderToday(agg);
}

render();
addEventListener("nt-progress", render);
