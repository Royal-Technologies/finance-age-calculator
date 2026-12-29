(() => {
    'use strict';

    const THEME_KEY = 'rt-finance-age-calculator-theme';
    const WEEKDAYS_EN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const WEEKDAYS_BN = ['রবিবার', 'সোমবার', 'মঙ্গলবার', 'বুধবার', 'বৃহস্পতিবার', 'শুক্রবার', 'শনিবার'];

    let amortMode = 'yearly';
    let lastMonthlySchedule = [];
    let lastYearlySchedule = [];
    let fdrMode = 'fdr';
    let bmiUnit = 'metric';

    const $ = (id) => document.getElementById(id);

    function escapeHtml(str) {
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function fmtBDT(num, decimals = 0) {
        if (!Number.isFinite(num)) return '৳ 0';
        return `৳ ${num.toLocaleString('en-IN', {
            minimumFractionDigits: decimals,
            maximumFractionDigits: decimals,
        })}`;
    }

    function showToast(msg) {
        const el = $('toast');
        el.textContent = msg;
        el.classList.add('show');
        clearTimeout(showToast._t);
        showToast._t = setTimeout(() => el.classList.remove('show'), 2200);
    }

    async function copyText(text, msg = 'Copied summary!') {
        try {
            await navigator.clipboard.writeText(text);
        } catch (_) {
            const ta = document.createElement('textarea');
            ta.value = text;
            document.body.appendChild(ta);
            ta.select();
            document.execCommand('copy');
            ta.remove();
        }
        showToast(msg);
    }

    function toIsoDate(d) {
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    }

    function parseLocalDate(str) {
        if (!str) return null;
        const [y, m, d] = str.split('-').map(Number);
        if (!y || !m || !d) return null;
        return new Date(y, m - 1, d);
    }

    /* ================= 1. AGE CALCULATOR ================= */
    function calcAge() {
        const dob = parseLocalDate($('ageDob').value);
        const cutoff = parseLocalDate($('ageCutoff').value);
        if (!dob || !cutoff || cutoff < dob) {
            $('ageError').classList.remove('hidden');
            $('ageOutput').classList.add('hidden');
            return;
        }
        $('ageError').classList.add('hidden');
        $('ageOutput').classList.remove('hidden');

        let years = cutoff.getFullYear() - dob.getFullYear();
        let months = cutoff.getMonth() - dob.getMonth();
        let days = cutoff.getDate() - dob.getDate();

        if (days < 0) {
            months -= 1;
            const prevMonthLastDay = new Date(cutoff.getFullYear(), cutoff.getMonth(), 0).getDate();
            days += prevMonthLastDay;
        }
        if (months < 0) {
            years -= 1;
            months += 12;
        }

        const totalDays = Math.round((cutoff - dob) / 86400000);
        const totalWeeks = Math.floor(totalDays / 7);
        const remDays = totalDays % 7;
        const totalMonths = years * 12 + months;
        const totalHours = totalDays * 24;

        // Next birthday from cutoff
        let nextBday = new Date(cutoff.getFullYear(), dob.getMonth(), dob.getDate());
        if (dob.getMonth() === 1 && dob.getDate() === 29 && nextBday.getMonth() !== 1) {
            nextBday = new Date(cutoff.getFullYear(), 1, 28);
        }
        if (nextBday <= cutoff) {
            let ny = cutoff.getFullYear() + 1;
            nextBday = new Date(ny, dob.getMonth(), dob.getDate());
            if (dob.getMonth() === 1 && dob.getDate() === 29 && nextBday.getMonth() !== 1) {
                nextBday = new Date(ny, 1, 28);
            }
        }
        const daysToNext = Math.round((nextBday - cutoff) / 86400000);

        $('ageExact').textContent = `${years} Years, ${months} Months, ${days} Days`;
        $('ageExactBn').textContent = `${years} বছর, ${months} মাস, ${days} দিন`;
        $('ageMonths').textContent = `${totalMonths.toLocaleString()} months`;
        $('ageWeeks').textContent = `${totalWeeks.toLocaleString()} wks, ${remDays} d`;
        $('ageDays').textContent = totalDays.toLocaleString();
        $('ageHours').textContent = totalHours.toLocaleString();
        $('ageBornDay').textContent = `${WEEKDAYS_EN[dob.getDay()]} (${WEEKDAYS_BN[dob.getDay()]})`;
        $('ageNextBday').textContent = `In ${daysToNext} days (${WEEKDAYS_EN[nextBday.getDay()]})`;
    }

    /* ================= 2. LOAN / EMI ================= */
    function calcEmi() {
        const P = Math.max(0, parseFloat($('emiAmount').value) || 0);
        const annualRate = Math.max(0, parseFloat($('emiRate').value) || 0);
        const rawTenure = Math.max(1, parseInt($('emiTenure').value, 10) || 1);
        const n = $('emiTenureUnit').value === 'years' ? rawTenure * 12 : rawTenure;
        const r = annualRate / 12 / 100;

        let emi = 0;
        if (P > 0) {
            emi = r === 0 ? P / n : (P * r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1);
        }
        const totalPayment = emi * n;
        const totalInterest = Math.max(0, totalPayment - P);
        const pPct = totalPayment > 0 ? (P / totalPayment) * 100 : 100;
        const iPct = 100 - pPct;

        $('emiMonthly').textContent = fmtBDT(emi);
        $('emiPrincipal').textContent = fmtBDT(P);
        $('emiTotalInterest').textContent = fmtBDT(totalInterest);
        $('emiTotalPayment').textContent = fmtBDT(totalPayment);
        $('emiPrincipalPct').textContent = `${pPct.toFixed(1)}%`;
        $('emiInterestPct').textContent = `${iPct.toFixed(1)}%`;
        $('emiDonutCenter').textContent = fmtBDT(Math.round(emi));

        // Update SVG Donut (circumference = 2 * pi * 68 ≈ 427.2566)
        const C = 2 * Math.PI * 68;
        const pLen = (pPct / 100) * C;
        const iLen = (iPct / 100) * C;
        $('emiArcPrincipal').setAttribute('stroke-dasharray', `${pLen.toFixed(2)} ${C.toFixed(2)}`);
        $('emiArcInterest').setAttribute('stroke-dasharray', `${iLen.toFixed(2)} ${C.toFixed(2)}`);
        $('emiArcInterest').setAttribute('stroke-dashoffset', `${(-pLen).toFixed(2)}`);

        // Build Monthly & Yearly Amortization Schedules
        lastMonthlySchedule = [];
        lastYearlySchedule = [];
        let balance = P;
        let yrObj = null;

        for (let m = 1; m <= n; m++) {
            const yearIdx = Math.ceil(m / 12);
            const opening = balance;
            const interest = opening * r;
            let principalPaid = emi - interest;
            if (m === n || principalPaid > opening) principalPaid = opening;
            balance = Math.max(0, opening - principalPaid);

            lastMonthlySchedule.push({
                period: `Month ${m}`,
                opening,
                principal: principalPaid,
                interest,
                ending: balance,
            });

            if (!yrObj || yrObj.year !== yearIdx) {
                yrObj = { year: yearIdx, period: `Year ${yearIdx}`, opening, principal: 0, interest: 0, ending: balance };
                lastYearlySchedule.push(yrObj);
            }
            yrObj.principal += principalPaid;
            yrObj.interest += interest;
            yrObj.ending = balance;
        }
        renderAmortization();
    }

    function renderAmortization() {
        const rows = amortMode === 'monthly' ? lastMonthlySchedule : lastYearlySchedule;
        $('amortCol1').textContent = amortMode === 'monthly' ? 'Month' : 'Year';
        $('amortBody').innerHTML = rows.map((row) => `
            <tr>
                <td>${escapeHtml(row.period)}</td>
                <td>${fmtBDT(row.opening)}</td>
                <td>${fmtBDT(row.principal)}</td>
                <td>${fmtBDT(row.interest)}</td>
                <td>${fmtBDT(row.ending)}</td>
            </tr>
        `).join('');
    }

    function exportAmortCsv() {
        const rows = amortMode === 'monthly' ? lastMonthlySchedule : lastYearlySchedule;
        if (!rows.length) return;
        const lines = ['Period,Opening Balance,Principal Paid,Interest Paid,Ending Balance'];
        rows.forEach((r) => {
            lines.push(`${r.period},${r.opening.toFixed(2)},${r.principal.toFixed(2)},${r.interest.toFixed(2)},${r.ending.toFixed(2)}`);
        });
        const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `loan-amortization-${amortMode}.csv`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        showToast('CSV exported!');
    }

    /* ================= 3. FDR / DPS ================= */
    function calcFdr() {
        const amt = Math.max(0, parseFloat($('fdrAmount').value) || 0);
        const rate = Math.max(0, parseFloat($('fdrRate').value) || 0) / 100;
        const rawT = Math.max(1, parseFloat($('fdrTenure').value) || 1);
        const years = $('fdrTenureUnit').value === 'months' ? rawT / 12 : rawT;
        const months = Math.max(1, Math.round(years * 12));
        const freq = parseInt($('fdrComp').value, 10) || 4;
        const taxSel = $('fdrTaxPreset').value;
        $('fdrCustomTaxWrap').classList.toggle('hidden', taxSel !== 'custom');
        const taxRate = (taxSel === 'custom'
            ? Math.max(0, Math.min(100, parseFloat($('fdrCustomTax').value) || 0))
            : parseFloat(taxSel)) / 100;

        let deposited = 0;
        let grossMaturity = 0;

        if (fdrMode === 'fdr') {
            deposited = amt;
            grossMaturity = amt * Math.pow(1 + rate / freq, freq * years);
        } else {
            // DPS: monthly deposits compounded at chosen frequency
            deposited = amt * months;
            const monthlyRate = Math.pow(1 + rate / freq, freq / 12) - 1;
            if (monthlyRate === 0) {
                grossMaturity = deposited;
            } else {
                // Annuity-due (deposit at start of each month)
                grossMaturity = amt * ((Math.pow(1 + monthlyRate, months) - 1) / monthlyRate) * (1 + monthlyRate);
            }
        }

        const grossProfit = Math.max(0, grossMaturity - deposited);
        const taxAmt = grossProfit * taxRate;
        const netProfit = grossProfit - taxAmt;
        const netMaturity = deposited + netProfit;
        const effYield = deposited > 0 ? (netProfit / deposited) * 100 : 0;

        $('fdrNetMaturity').textContent = fmtBDT(netMaturity);
        $('fdrEffYield').textContent = `Net Return Over Tenure: ${effYield.toFixed(2)}%`;
        $('fdrDeposited').textContent = fmtBDT(deposited);
        $('fdrGrossProfit').textContent = fmtBDT(grossProfit);
        $('fdrTaxAmt').textContent = fmtBDT(taxAmt);
        $('fdrNetProfit').textContent = fmtBDT(netProfit);

        const total = Math.max(1, grossMaturity);
        $('fdrBarPrincipal').style.width = `${(deposited / total) * 100}%`;
        $('fdrBarNetProfit').style.width = `${(netProfit / total) * 100}%`;
        $('fdrBarTax').style.width = `${(taxAmt / total) * 100}%`;
    }

    /* ================= 4. BMI CALCULATOR ================= */
    function calcBmi() {
        let heightM = 0;
        let weightKg = 0;
        if (bmiUnit === 'metric') {
            heightM = (parseFloat($('bmiCm').value) || 0) / 100;
            weightKg = parseFloat($('bmiKg').value) || 0;
        } else {
            const ft = parseFloat($('bmiFt').value) || 0;
            const inch = parseFloat($('bmiIn').value) || 0;
            heightM = (ft * 12 + inch) * 0.0254;
            weightKg = (parseFloat($('bmiLb').value) || 0) * 0.45359237;
        }
        if (heightM <= 0 || weightKg <= 0) {
            $('bmiScore').textContent = '—';
            return;
        }
        const bmi = weightKg / (heightM * heightM);
        let category = 'Normal';
        let color = 'var(--ok)';
        if (bmi < 18.5) { category = 'Underweight'; color = 'var(--info)'; }
        else if (bmi < 25) { category = 'Normal Weight'; color = 'var(--ok)'; }
        else if (bmi < 30) { category = 'Overweight'; color = 'var(--warn)'; }
        else { category = 'Obese'; color = 'var(--danger)'; }

        const minKg = 18.5 * heightM * heightM;
        const maxKg = 24.9 * heightM * heightM;
        const idealKg = 22 * heightM * heightM;
        let deltaText = 'Within healthy range ✓';
        if (weightKg < minKg) deltaText = `Gain ~${(minKg - weightKg).toFixed(1)} kg`;
        else if (weightKg > maxKg) deltaText = `Lose ~${(weightKg - maxKg).toFixed(1)} kg`;

        $('bmiScore').textContent = bmi.toFixed(1);
        const badge = $('bmiBadge');
        badge.textContent = category;
        badge.style.background = color;

        const pct = Math.max(0, Math.min(100, ((bmi - 15) / (40 - 15)) * 100));
        $('bmiNeedle').style.left = `${pct}%`;

        $('bmiHealthyRange').textContent = `${minKg.toFixed(1)} – ${maxKg.toFixed(1)} kg (${(minKg * 2.20462).toFixed(0)}–${(maxKg * 2.20462).toFixed(0)} lb)`;
        $('bmiIdeal').textContent = `${idealKg.toFixed(1)} kg (${(idealKg * 2.20462).toFixed(0)} lb)`;
        $('bmiDelta').textContent = deltaText;
    }

    function initTheme() {
        const saved = localStorage.getItem(THEME_KEY);
        const theme = saved === 'dark' || saved === 'light'
            ? saved
            : (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
        applyTheme(theme);
        $('themeToggle').addEventListener('click', () => {
            const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
            applyTheme(next);
            localStorage.setItem(THEME_KEY, next);
        });
    }

    function applyTheme(theme) {
        document.documentElement.setAttribute('data-theme', theme);
        $('themeIcon').textContent = theme === 'dark' ? '☀️' : '🌙';
    }

    function init() {
        initTheme();

        const today = new Date();
        $('ageCutoff').value = toIsoDate(today);

        // Tabs
        document.querySelectorAll('.tab-btn').forEach((btn) => {
            btn.addEventListener('click', () => {
                const t = btn.dataset.tab;
                document.querySelectorAll('.tab-btn').forEach((b) => {
                    const active = b === btn;
                    b.classList.toggle('active', active);
                    b.setAttribute('aria-selected', String(active));
                });
                document.querySelectorAll('.tab-panel').forEach((p) => {
                    p.classList.toggle('active', p.id === `tab-${t}`);
                });
            });
        });

        // Age bindings
        ['ageDob', 'ageCutoff'].forEach((id) => $(id).addEventListener('change', calcAge));
        $('ageSetToday').addEventListener('click', () => { $('ageCutoff').value = toIsoDate(new Date()); calcAge(); });
        $('ageSetMonthStart').addEventListener('click', () => {
            const d = new Date();
            $('ageCutoff').value = toIsoDate(new Date(d.getFullYear(), d.getMonth(), 1));
            calcAge();
        });
        $('ageSetMonthEnd').addEventListener('click', () => {
            const d = new Date();
            $('ageCutoff').value = toIsoDate(new Date(d.getFullYear(), d.getMonth() + 1, 0));
            calcAge();
        });
        $('ageCopyBtn').addEventListener('click', () => copyText(
            `Age Summary\nDOB: ${$('ageDob').value}\nAs of: ${$('ageCutoff').value}\nExact Age: ${$('ageExact').textContent}\nTotal Days: ${$('ageDays').textContent}\nBorn On: ${$('ageBornDay').textContent}\nNext Birthday: ${$('ageNextBday').textContent}`
        ));
        $('ageResetBtn').addEventListener('click', () => {
            $('ageDob').value = '1998-05-15';
            $('ageCutoff').value = toIsoDate(new Date());
            calcAge();
        });

        // EMI bindings
        ['emiAmount', 'emiRate', 'emiTenure', 'emiTenureUnit'].forEach((id) => {
            $(id).addEventListener('input', calcEmi);
            $(id).addEventListener('change', calcEmi);
        });
        document.querySelectorAll('.seg-btn[data-amort]').forEach((btn) => {
            btn.addEventListener('click', () => {
                amortMode = btn.dataset.amort;
                document.querySelectorAll('.seg-btn[data-amort]').forEach((b) => b.classList.toggle('active', b === btn));
                renderAmortization();
            });
        });
        $('exportCsvBtn').addEventListener('click', exportAmortCsv);
        $('emiCopyBtn').addEventListener('click', () => copyText(
            `Loan / EMI Summary\nLoan: ${$('emiPrincipal').textContent}\nRate: ${$('emiRate').value}% | Tenure: ${$('emiTenure').value} ${$('emiTenureUnit').value}\nMonthly EMI: ${$('emiMonthly').textContent}\nTotal Interest: ${$('emiTotalInterest').textContent}\nTotal Payment: ${$('emiTotalPayment').textContent}`
        ));
        $('emiResetBtn').addEventListener('click', () => {
            $('emiAmount').value = '1000000';
            $('emiRate').value = '11.5';
            $('emiTenure').value = '5';
            $('emiTenureUnit').value = 'years';
            calcEmi();
        });

        // FDR/DPS bindings
        document.querySelectorAll('.seg-btn[data-fdr-mode]').forEach((btn) => {
            btn.addEventListener('click', () => {
                fdrMode = btn.dataset.fdrMode;
                document.querySelectorAll('.seg-btn[data-fdr-mode]').forEach((b) => b.classList.toggle('active', b === btn));
                $('fdrAmountLabel').textContent = fdrMode === 'fdr' ? 'Fixed Deposit Amount (৳)' : 'Monthly Deposit / Installment (৳)';
                $('fdrAmount').value = fdrMode === 'fdr' ? '500000' : '5000';
                $('fdrComp').value = fdrMode === 'fdr' ? '4' : '12';
                calcFdr();
            });
        });
        ['fdrAmount', 'fdrRate', 'fdrTenure', 'fdrTenureUnit', 'fdrComp', 'fdrTaxPreset', 'fdrCustomTax'].forEach((id) => {
            $(id).addEventListener('input', calcFdr);
            $(id).addEventListener('change', calcFdr);
        });
        $('fdrCopyBtn').addEventListener('click', () => copyText(
            `${fdrMode.toUpperCase()} Summary\nTotal Deposited: ${$('fdrDeposited').textContent}\nGross Profit: ${$('fdrGrossProfit').textContent}\nTax Deducted: ${$('fdrTaxAmt').textContent}\nNet Profit: ${$('fdrNetProfit').textContent}\nNet Maturity Receivable: ${$('fdrNetMaturity').textContent}`
        ));
        $('fdrResetBtn').addEventListener('click', () => {
            $('fdrAmount').value = fdrMode === 'fdr' ? '500000' : '5000';
            $('fdrRate').value = '9.5';
            $('fdrTenure').value = '3';
            $('fdrTenureUnit').value = 'years';
            $('fdrTaxPreset').value = '10';
            calcFdr();
        });

        // BMI bindings
        document.querySelectorAll('.seg-btn[data-bmi-unit]').forEach((btn) => {
            btn.addEventListener('click', () => {
                bmiUnit = btn.dataset.bmiUnit;
                document.querySelectorAll('.seg-btn[data-bmi-unit]').forEach((b) => b.classList.toggle('active', b === btn));
                $('bmiMetricInputs').classList.toggle('hidden', bmiUnit !== 'metric');
                $('bmiImperialInputs').classList.toggle('hidden', bmiUnit !== 'imperial');
                calcBmi();
            });
        });
        ['bmiCm', 'bmiKg', 'bmiFt', 'bmiIn', 'bmiLb'].forEach((id) => $(id).addEventListener('input', calcBmi));
        $('bmiCopyBtn').addEventListener('click', () => copyText(
            `BMI Summary\nBMI: ${$('bmiScore').textContent} (${$('bmiBadge').textContent})\nHealthy Range: ${$('bmiHealthyRange').textContent}\nIdeal Weight: ${$('bmiIdeal').textContent}\nStatus: ${$('bmiDelta').textContent}`
        ));
        $('bmiResetBtn').addEventListener('click', () => {
            $('bmiCm').value = '170';
            $('bmiKg').value = '68';
            $('bmiFt').value = '5';
            $('bmiIn').value = '7';
            $('bmiLb').value = '150';
            calcBmi();
        });

        calcAge();
        calcEmi();
        calcFdr();
        calcBmi();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
