/**
 * JOIN US — OPTIMIZED CORE SCRIPT
 * Consolidates Grid, Chatbot, Manual Apply, and Resume Parsing
 */
(function() {
    "use strict";

    // --- HELPERS ---
    const $ = (id) => document.getElementById(id);
    const $$ = (sel) => document.querySelectorAll(sel);
    const tween = (el, vars) => window.gsap && gsap.fromTo(el, {opacity:0, y:20}, {opacity:1, y:0, duration:0.4, ease:"power2.out", ...vars});

    // --- STATE ---
    const State = {
        city: 'bangalore',
        search: '',
        jobs: [],
        customJobs: [],
        chatbot: { step: 0, data: {}, active: false },
        resume: null
    };

    // --- UI CACHE ---
    const UI = {
        grid: $('jobsGrid'), empty: $('emptyState'), title: $('cityTitle'),
        search: $('jobSearch'), badges: { bgl: $('badgeBangalore'), hyd: $('badgeHyderabad') },
        chat: { modal: $('chatbotModal'), body: $('chatBody'), input: $('chatInput'), area: $('chatInputArea'), send: $('chatSend') },
        manual: { modal: $('applyOverlay'), form: $('applyForm'), badge: $('autofillBadge') },
        job: { modal: $('jobModal'), content: $('jobModalContent') }
    };

    // --- CORE LOGIC ---
    const App = {
        init() {
            this.loadData();
            this.bindEvents();
            this.render();
            if (window.gsap) gsap.registerPlugin(ScrollTrigger);
        },

        loadData() {
            try {
                State.customJobs = JSON.parse(localStorage.getItem('hr_custom_jobs')) || [];
                State.customJobs.forEach(j => j.city = (j.city || 'bangalore').toLowerCase());
            } catch(e) { State.customJobs = []; }
        },

        getAllJobs() {
            return [...State.jobs, ...State.customJobs.filter(j => j.live !== false)];
        },

        render() {
            const all = this.getAllJobs();
            const filtered = all.filter(j => 
                j.city === State.city && 
                (!State.search || j.title.toLowerCase().includes(State.search) || j.department.toLowerCase().includes(State.search))
            );

            // Update Badges
            UI.badges.bgl.textContent = all.filter(j => j.city === 'bangalore').length;
            UI.badges.hyd.textContent = all.filter(j => j.city === 'hyderabad').length;

            UI.title.textContent = `${State.city.charAt(0).toUpperCase() + State.city.slice(1)} Openings`;
            UI.grid.innerHTML = filtered.map(j => `
                <div class="cp-job-card" onclick="App.openJob(${j.id})">
                    <div style="font-size:1.5rem; margin-bottom:12px">${j.icon || '💼'}</div>
                    <div class="cp-job-title">${j.title}</div>
                    <div style="color:var(--muted); font-size:0.85rem">${j.department}</div>
                </div>
            `).join('');

            UI.empty.style.display = filtered.length ? 'none' : 'block';
            if (filtered.length) tween(".cp-job-card", {stagger: 0.05});
        },

        openJob(id) {
            const job = this.getAllJobs().find(j => j.id === id);
            if (!job) return;
            UI.job.content.innerHTML = `<h2>${job.title}</h2><p>${job.department} · ${job.city}</p><hr><p>${job.description || 'No description provided.'}</p>`;
            UI.job.modal.classList.add('open');
            $('jobApplyBtn').onclick = () => { UI.job.modal.classList.remove('open'); Chatbot.start(); };
            $('jobApplyManualBtn').onclick = () => { UI.job.modal.classList.remove('open'); ManualApply.open(job); };
        },

        bindEvents() {
            UI.search.oninput = (e) => { State.search = e.target.value.toLowerCase(); this.render(); };
            $('navBangalore').onclick = () => { State.city = 'bangalore'; this.render(); $$('.cp-nav-item').forEach(el => el.classList.remove('active')); $('navBangalore').classList.add('active'); };
            $('navHyderabad').onclick = () => { State.city = 'hyderabad'; this.render(); $$('.cp-nav-item').forEach(el => el.classList.remove('active')); $('navHyderabad').classList.add('active'); };
            $('cpHamburger').onclick = () => $('cpSidebar').classList.toggle('active');
            $('hrLoginBtn').onclick = () => $('hrModal').classList.add('open');
            $('hrClose').onclick = () => $('hrModal').classList.remove('open');
            $('jobModalClose').onclick = () => UI.job.modal.classList.remove('open');
            $('openChatbot').onclick = () => Chatbot.start();
            $('cpFab').onclick = () => Chatbot.start();
            window.onclick = (e) => { if (e.target.classList.contains('cp-modal') || e.target.id === 'applyOverlay') e.target.classList.remove('open'); };
        }
    };

    // --- CHATBOT MODULE ---
    const Chatbot = {
        STEPS: [
            { key: 'firstName', q: "Hi! I'm Aria. What's your **first name**?", type: 'text' },
            { key: 'lastName', q: "Got it! And your **last name**?", type: 'text' },
            { key: 'email', q: "What's your **email**?", type: 'email' },
            { key: 'resume', q: "Great! Please upload your **resume**.", type: 'file' }
        ],
        
        start() {
            UI.chat.modal.classList.add('open');
            UI.chat.body.innerHTML = '';
            State.chatbot = { step: 0, data: {}, active: true };
            this.ask();
        },

        ask() {
            const step = this.STEPS[State.chatbot.step];
            this.msg(step.q, 'bot');
            UI.chat.area.style.display = step.type === 'file' ? 'none' : 'flex';
            $('filePanel').style.display = step.type === 'file' ? 'block' : 'none';
        },

        msg(text, side) {
            const div = document.createElement('div');
            div.className = `cp-msg ${side}`;
            div.innerHTML = text.replace(/\*\*(.*?)\*\*/g, '<b>$1</b>');
            UI.chat.body.appendChild(div);
            UI.chat.body.scrollTop = UI.chat.body.scrollHeight;
        },

        async handleInput() {
            const val = UI.chat.input.value.trim();
            if (!val) return;
            const step = this.STEPS[State.chatbot.step];
            State.chatbot.data[step.key] = val;
            this.msg(val, 'user');
            UI.chat.input.value = '';
            State.chatbot.step++;
            if (State.chatbot.step < this.STEPS.length) this.ask();
            else this.finish();
        },

        finish() {
            this.msg("Thanks! Your application is complete. 🚀", 'bot');
            UI.chat.area.style.display = 'none';
            setTimeout(() => UI.chat.modal.classList.remove('open'), 3000);
        }
    };

    // --- RESUME PARSER ---
    const Parser = {
        async parse(file) {
            const ext = file.name.split('.').pop().toLowerCase();
            let text = "";
            try {
                if (ext === 'pdf') {
                    pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
                    const pdf = await pdfjsLib.getDocument({ data: await file.arrayBuffer() }).promise;
                    for (let i=1; i<=pdf.numPages; i++) text += (await (await pdf.getPage(i)).getTextContent()).items.map(m => m.str).join(' ');
                } else if (ext === 'docx') {
                    text = (await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() })).value;
                }
                return this.extract(text);
            } catch(e) { return null; }
        },
        extract(text) {
            const email = text.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/)?.[0];
            const phone = text.match(/(\+?\d{1,3}[-.\s]?)?\(?\d{3,4}\)?[-.\s]?\d{3,4}[-.\s]?\d{4,9}/)?.[0];
            const names = text.split('\n').find(l => l.length > 5 && !l.includes('@'))?.split(/\s+/) || [];
            return { email, phone, firstName: names[0], lastName: names[names.length-1] };
        }
    };

    // --- MANUAL APPLY ---
    const ManualApply = {
        open(job) {
            UI.manual.modal.classList.add('open');
            $('applyJobTitle').textContent = job.title;
            const roles = App.getAllJobs();
            $('afPosition').innerHTML = roles.map(r => `<option value="${r.id}">${r.title}</option>`).join('');
            $('afPosition').value = job.id;
        },
        async handleFile(file) {
            $('afFileName').textContent = "Parsing...";
            const info = await Parser.parse(file);
            if (info) {
                if (info.email) $('afEmail').value = info.email;
                if (info.phone) $('afPhone').value = info.phone;
                if (info.firstName) $('afFirstName').value = info.firstName;
                if (info.lastName) $('afLastName').value = info.lastName;
                UI.manual.badge.style.display = 'block';
            }
            $('afFileName').textContent = file.name;
        }
    };

    // --- WIRE UP ---
    UI.chat.send.onclick = () => Chatbot.handleInput();
    UI.chat.input.onkeydown = (e) => e.key === 'Enter' && Chatbot.handleInput();
    $('applyClose').onclick = () => UI.manual.modal.classList.remove('open');
    $('afResumeInput').onchange = (e) => e.target.files[0] && ManualApply.handleFile(e.target.files[0]);
    $('applyForm').onsubmit = (e) => {
        e.preventDefault();
        $('afSubmit').textContent = "Submitting...";
        setTimeout(() => {
            UI.manual.modal.classList.remove('open');
            $('applyForm').reset();
            $('afSubmit').textContent = "Submit Application 🚀";
            $('applyToast').style.display = 'flex';
            setTimeout(() => $('applyToast').style.display = 'none', 4000);
        }, 1500);
    };

    App.init();
})();
