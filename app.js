// App state manager
const state = {
    apiKey: localStorage.getItem('chefday_gemini_key') || '',
    isDemoMode: true,
    currentPlan: null,
    checkedGroceries: {}, // Map of grocery-item-id -> boolean
    checkedSteps: {},     // Map of step-index -> boolean
};

// Fun cooking-related loading messages to show during generation
const LOADING_MESSAGES = [
    "Chopping fresh vegetables...",
    "Estimating ingredient costs & budget viability...",
    "Consulting the Chef AI cookbook...",
    "Whisking egg whites to soft peaks...",
    "Arranging meal schedules around your day...",
    "Optimizing grocery lists for zero waste...",
    "Substituting premium items for cost savings..."
];

// Document Elements
const els = {
    toggleApiBtn: document.getElementById('toggle-api-btn'),
    apiDrawer: document.getElementById('api-drawer'),
    apiKeyInput: document.getElementById('api-key-input'),
    saveApiBtn: document.getElementById('save-api-btn'),
    clearApiBtn: document.getElementById('clear-api-btn'),
    apiStatusMsg: document.getElementById('api-status-msg'),
    
    plannerForm: document.getElementById('planner-form'),
    generateBtn: document.getElementById('generate-btn'),
    
    resultsEmpty: document.getElementById('results-empty'),
    resultsLoading: document.getElementById('results-loading'),
    resultsContent: document.getElementById('results-content'),
    loadingMessage: document.getElementById('loading-message'),
    
    mealSummaryBadge: document.getElementById('meal-summary-badge'),
    breakfastTitle: document.getElementById('breakfast-title'),
    breakfastTime: document.getElementById('breakfast-time'),
    breakfastDifficulty: document.getElementById('breakfast-difficulty'),
    
    lunchTitle: document.getElementById('lunch-title'),
    lunchTime: document.getElementById('lunch-time'),
    lunchDifficulty: document.getElementById('lunch-difficulty'),
    
    dinnerTitle: document.getElementById('dinner-title'),
    dinnerTime: document.getElementById('dinner-time'),
    dinnerDifficulty: document.getElementById('dinner-difficulty'),
    
    budgetGauge: document.getElementById('budget-gauge'),
    budgetScore: document.getElementById('budget-score'),
    estCost: document.getElementById('est-cost'),
    targetCostDisplay: document.getElementById('target-cost-display'),
    budgetStatusBar: document.getElementById('budget-status-bar'),
    feasibilityVerdict: document.getElementById('feasibility-verdict'),
    substituteList: document.getElementById('substitute-list'),
    
    groceryListContainer: document.getElementById('grocery-list-container'),
    checkAllGroceriesBtn: document.getElementById('check-all-groceries'),
    
    roadmapProgressBadge: document.getElementById('roadmap-progress-badge'),
    roadmapProgressFill: document.getElementById('roadmap-progress-fill'),
    roadmapProgressPercent: document.getElementById('roadmap-progress-percent'),
    roadmapStepsContainer: document.getElementById('roadmap-steps-container'),
    
    confettiContainer: document.getElementById('confetti-container')
};

// Initialize Application
function init() {
    setupEventListeners();
    updateApiStatusUI();
}

// Event Listeners Setup
function setupEventListeners() {
    // API key Drawer controls
    els.toggleApiBtn.addEventListener('click', () => {
        els.apiDrawer.classList.toggle('hidden');
    });

    els.saveApiBtn.addEventListener('click', () => {
        const key = els.apiKeyInput.value.trim();
        if (key) {
            state.apiKey = key;
            localStorage.setItem('chefday_gemini_key', key);
            state.isDemoMode = false;
            updateApiStatusUI();
            els.apiDrawer.classList.add('hidden');
        }
    });

    els.clearApiBtn.addEventListener('click', () => {
        state.apiKey = '';
        localStorage.removeItem('chefday_gemini_key');
        els.apiKeyInput.value = '';
        state.isDemoMode = true;
        updateApiStatusUI();
    });

    // Form generation handler
    els.plannerForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        await generatePlan();
    });

    // Grocery "Check All" trigger
    els.checkAllGroceriesBtn.addEventListener('click', () => {
        const checkboxes = els.groceryListContainer.querySelectorAll('input[type="checkbox"]');
        const allChecked = Array.from(checkboxes).every(cb => cb.checked);
        
        checkboxes.forEach(cb => {
            cb.checked = !allChecked;
            const itemId = cb.dataset.itemId;
            state.checkedGroceries[itemId] = !allChecked;
            
            const cardEl = cb.closest('.checklist-item');
            if (!allChecked) {
                cardEl.classList.add('checked');
            } else {
                cardEl.classList.remove('checked');
            }
        });
    });
}

// Update API drawer elements based on current state
function updateApiStatusUI() {
    if (state.apiKey) {
        state.isDemoMode = false;
        els.apiKeyInput.value = state.apiKey;
        els.clearApiBtn.classList.remove('hidden');
        els.saveApiBtn.classList.add('hidden');
        els.apiStatusMsg.innerHTML = `<span class="status-badge active"><i class="fa-solid fa-circle-check"></i> Live Gemini AI Mode Active</span>`;
    } else {
        state.isDemoMode = true;
        els.apiKeyInput.value = '';
        els.clearApiBtn.classList.add('hidden');
        els.saveApiBtn.classList.remove('hidden');
        els.apiStatusMsg.innerHTML = `<span class="status-badge demo"><i class="fa-solid fa-circle-play"></i> Running in Demo Mode (No Key)</span>`;
    }
}

// Main Plan Generation Controller
async function generatePlan() {
    // Collect form data
    const formData = {
        dayStyle: document.getElementById('day-style').value,
        cookTime: document.getElementById('cook-time').value,
        dietPref: document.getElementById('diet-pref').value,
        servings: parseInt(document.getElementById('servings').value) || 2,
        budgetLevel: document.getElementById('budget-level').value,
        budgetAmount: parseFloat(document.getElementById('budget-amount').value) || 25,
        dislikes: document.getElementById('dislikes-input').value.trim()
    };

    // Transition UI to loading state
    els.resultsEmpty.classList.add('hidden');
    els.resultsContent.classList.add('hidden');
    els.resultsLoading.classList.remove('hidden');
    
    // Cycle loading messages
    let msgIdx = 0;
    els.loadingMessage.innerText = LOADING_MESSAGES[0];
    const msgInterval = setInterval(() => {
        msgIdx = (msgIdx + 1) % LOADING_MESSAGES.length;
        els.loadingMessage.innerText = LOADING_MESSAGES[msgIdx];
    }, 1500);

    try {
        let planData;
        if (state.isDemoMode) {
            // Wait 1.8 seconds to feel like standard AI computation
            await new Promise(resolve => setTimeout(resolve, 1800));
            planData = getDemoPlan(formData);
        } else {
            planData = await fetchLiveGeminiPlan(formData);
        }
        
        // Save to state & render
        state.currentPlan = planData;
        state.checkedGroceries = {};
        state.checkedSteps = {};
        
        renderPlan(planData, formData);
        
        els.resultsLoading.classList.add('hidden');
        els.resultsContent.classList.remove('hidden');
    } catch (err) {
        console.error(err);
        alert(`Error generating plan: ${err.message || 'Unknown network error'}. Falling back to Demo Mode.`);
        // Fallback to Demo Mode on API error
        const planData = getDemoPlan(formData);
        state.currentPlan = planData;
        state.checkedGroceries = {};
        state.checkedSteps = {};
        renderPlan(planData, formData);
        els.resultsLoading.classList.add('hidden');
        els.resultsContent.classList.remove('hidden');
    } finally {
        clearInterval(msgInterval);
    }
}

// Render dynamic results
function renderPlan(plan, inputs) {
    // 1. Menu Overview
    els.mealSummaryBadge.innerText = `3 Meals • ${inputs.servings} Servings`;
    
    els.breakfastTitle.innerText = plan.breakfast.title;
    els.breakfastTime.innerText = plan.breakfast.time;
    els.breakfastDifficulty.innerText = plan.breakfast.difficulty;
    
    els.lunchTitle.innerText = plan.lunch.title;
    els.lunchTime.innerText = plan.lunch.time;
    els.lunchDifficulty.innerText = plan.lunch.difficulty;
    
    els.dinnerTitle.innerText = plan.dinner.title;
    els.dinnerTime.innerText = plan.dinner.time;
    els.dinnerDifficulty.innerText = plan.dinner.difficulty;
    
    // 2. Budget Feasibility
    const scoreVal = parseFloat(plan.budget.feasibilityScore) || 7.0;
    els.budgetScore.innerText = scoreVal.toFixed(1);
    
    // Update Circular Gauge border color / angle
    const angle = (scoreVal / 10) * 360;
    let gaugeColor = 'var(--accent-emerald)';
    if (scoreVal < 5) gaugeColor = 'var(--accent-rose)';
    else if (scoreVal < 8) gaugeColor = 'var(--accent-amber)';
    els.budgetGauge.style.background = `conic-gradient(${gaugeColor} ${angle}deg, rgba(255,255,255,0.05) 0deg)`;
    
    els.estCost.innerText = `$${plan.budget.estimatedCost.toFixed(2)}`;
    els.targetCostDisplay.innerText = `$${inputs.budgetAmount.toFixed(2)}`;
    
    // Budget Status Bar
    const costPercent = Math.min((plan.budget.estimatedCost / inputs.budgetAmount) * 100, 100);
    els.budgetStatusBar.style.width = `${costPercent}%`;
    if (costPercent > 100) {
        els.budgetStatusBar.style.background = 'var(--accent-rose)';
    } else if (costPercent > 80) {
        els.budgetStatusBar.style.background = 'var(--accent-amber)';
    } else {
        els.budgetStatusBar.style.background = 'linear-gradient(90deg, var(--accent-emerald) 0%, var(--accent-teal) 100%)';
    }
    
    // Verdict Icon & Text
    let verdictIcon = '<i class="fa-solid fa-circle-check success-color"></i>';
    if (scoreVal < 5) verdictIcon = '<i class="fa-solid fa-circle-exclamation danger-color"></i>';
    else if (scoreVal < 8) verdictIcon = '<i class="fa-solid fa-triangle-exclamation warning-color"></i>';
    
    els.feasibilityVerdict.innerHTML = `${verdictIcon} ${plan.budget.verdict}`;
    
    // Substitutes list
    els.substituteList.innerHTML = '';
    plan.budget.substitutes.forEach(tip => {
        const li = document.createElement('li');
        li.innerText = tip;
        els.substituteList.appendChild(li);
    });
    
    // 3. Grocery Checklist
    els.groceryListContainer.innerHTML = '';
    let itemIdx = 0;
    plan.groceryList.forEach(group => {
        const groupTitle = document.createElement('div');
        groupTitle.className = 'grocery-group-title';
        groupTitle.innerText = group.category;
        els.groceryListContainer.appendChild(groupTitle);
        
        group.items.forEach(item => {
            const id = `grocery-${itemIdx++}`;
            state.checkedGroceries[id] = false;
            
            const itemLabel = document.createElement('label');
            itemLabel.className = 'checklist-item';
            itemLabel.innerHTML = `
                <input type="checkbox" data-item-id="${id}">
                <span class="item-text">${item}</span>
            `;
            
            const checkbox = itemLabel.querySelector('input');
            checkbox.addEventListener('change', (e) => {
                state.checkedGroceries[id] = e.target.checked;
                if (e.target.checked) {
                    itemLabel.classList.add('checked');
                } else {
                    itemLabel.classList.remove('checked');
                }
            });
            
            els.groceryListContainer.appendChild(itemLabel);
        });
    });
    
    // 4. Cooking Roadmap Steps
    els.roadmapStepsContainer.innerHTML = '';
    plan.cookingSteps.forEach((step, idx) => {
        state.checkedSteps[idx] = false;
        
        const stepCard = document.createElement('div');
        stepCard.className = 'roadmap-step';
        stepCard.dataset.stepIdx = idx;
        
        stepCard.innerHTML = `
            <div class="roadmap-step-dot"></div>
            <div class="roadmap-step-time">${step.time}</div>
            <div class="roadmap-step-header">
                <h4>${step.text}</h4>
                <span class="step-meal-tag ${step.meal}">${step.meal}</span>
            </div>
            <p class="roadmap-step-desc">${step.desc}</p>
        `;
        
        // Clicking the step headers checks it off
        stepCard.addEventListener('click', (e) => {
            // Ignore checkbox click logic conflicts if we expand details, but here it's full card toggle
            toggleStepCompleted(idx, stepCard);
        });
        
        els.roadmapStepsContainer.appendChild(stepCard);
    });
    
    updateProgressUI();
}

// Complete individual cooking steps and recalculate progress bar
function toggleStepCompleted(idx, stepCardEl) {
    const isCompleted = !state.checkedSteps[idx];
    state.checkedSteps[idx] = isCompleted;
    
    if (isCompleted) {
        stepCardEl.classList.add('completed');
    } else {
        stepCardEl.classList.remove('completed');
    }
    
    updateProgressUI();
    
    // Check if everything is done!
    const stepCount = Object.keys(state.checkedSteps).length;
    const completedCount = Object.values(state.checkedSteps).filter(Boolean).length;
    
    if (stepCount > 0 && completedCount === stepCount) {
        triggerConfettiCelebration();
    }
}

// Update progress bar & completion numbers
function updateProgressUI() {
    const total = Object.keys(state.checkedSteps).length;
    const completed = Object.values(state.checkedSteps).filter(Boolean).length;
    
    els.roadmapProgressBadge.innerText = `${completed}/${total} Done`;
    
    const percentage = total > 0 ? Math.round((completed / total) * 100) : 0;
    els.roadmapProgressFill.style.width = `${percentage}%`;
    els.roadmapProgressPercent.innerText = `${percentage}% Completed`;
}

// Confetti Celebration
function triggerConfettiCelebration() {
    els.confettiContainer.innerHTML = '';
    const colors = ['#10b981', '#34d399', '#06b6d4', '#eab308', '#a855f7', '#f43f5e'];
    
    for (let i = 0; i < 100; i++) {
        const piece = document.createElement('div');
        piece.className = 'confetti-piece';
        piece.style.left = `${Math.random() * 100}vw`;
        piece.style.backgroundColor = colors[Math.floor(Math.random() * colors.length)];
        
        // Random dimensions
        const size = Math.random() * 8 + 6;
        piece.style.width = `${size}px`;
        piece.style.height = `${size}px`;
        piece.style.borderRadius = Math.random() > 0.5 ? '50%' : '0%';
        
        // Anim speeds
        piece.style.animationDuration = `${Math.random() * 2 + 1.5}s`;
        piece.style.animationDelay = `${Math.random() * 0.5}s`;
        
        els.confettiContainer.appendChild(piece);
    }
}

// CALL LIVE GEMINI API
async function fetchLiveGeminiPlan(inputs) {
    const prompt = `
Generate a single-day cooking plan and shopping roadmap for a user with the following profile:
- Day style (schedule pace): ${inputs.dayStyle}
- Cumulative cooking time allowed: ${inputs.cookTime}
- Dietary restrictions: ${inputs.dietPref}
- Number of people to feed (serving size): ${inputs.servings}
- Budget category profile: ${inputs.budgetLevel}
- Absolute shopping budget limit: $${inputs.budgetAmount}
- Personal dislikes or allergens: ${inputs.dislikes || "None"}

You must return valid, parseable JSON conforming EXACTLY to the following schema. Do not return any other text, markdown wrapper, or comments. Just the raw JSON.

JSON Schema structure:
{
  "breakfast": { "title": "Recipe name", "time": "e.g., 10m", "difficulty": "Easy/Medium/Hard" },
  "lunch": { "title": "Recipe name", "time": "e.g., 15m", "difficulty": "Easy/Medium/Hard" },
  "dinner": { "title": "Recipe name", "time": "e.g., 25m", "difficulty": "Easy/Medium/Hard" },
  "budget": {
    "estimatedCost": 18.50, // Float, estimated grocery cost in USD for all 3 meals at the requested servings
    "feasibilityScore": 9.2, // Float from 0.0 to 10.0 indicating budget feasibility relative to target limit
    "verdict": "Verdict summary sentence about feasibility",
    "substitutes": [
       "Substitute suggestion 1 (e.g. swap salmon for tilapia to save $5)",
       "Substitute suggestion 2"
    ]
  },
  "groceryList": [
    {
      "category": "Produce/Pantry/Dairy/etc.",
      "items": ["Ingredient A with quantity", "Ingredient B"]
    }
  ],
  "cookingSteps": [
    {
      "time": "e.g., Morning Prep, 12:00 PM, 6:00 PM",
      "text": "Core cooking instruction",
      "desc": "Detail about how to complete this instruction, cook tips, or cleanup step",
      "meal": "prep / breakfast / lunch / dinner" // category tag
    }
  ]
}
`;

    // call the Gemini API endpoint
    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${state.apiKey}`;
    const response = await fetch(url, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({
            contents: [{
                parts: [{ text: prompt }]
            }],
            generationConfig: {
                responseMimeType: "application/json"
            }
        })
    });

    if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error?.message || `API HTTP error: ${response.status}`);
    }

    const data = await response.json();
    const responseText = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!responseText) {
        throw new Error("Empty response received from Gemini API");
    }

    // Try parsing the JSON
    return JSON.parse(responseText);
}

// SMART MOCK DATABASE FOR HIGH-FIDELITY DEMO MODE
function getDemoPlan(inputs) {
    // Generate recipes based on diet and budget
    const diet = inputs.dietPref;
    const budget = inputs.budgetLevel;
    const isBusy = inputs.dayStyle === 'busy';
    const servings = inputs.servings;
    
    // Base cost multipliers
    let baseCostPerServing = 6; // balanced
    if (budget === 'thrifty') baseCostPerServing = 3.5;
    if (budget === 'premium') baseCostPerServing = 10;
    
    let estimatedCost = baseCostPerServing * servings;
    // Adjust slightly for randomness
    estimatedCost += (Math.random() * 2 - 1) * servings;
    estimatedCost = Math.max(5.5, parseFloat(estimatedCost.toFixed(2)));
    
    // Calculate feasibility score
    let feasibilityScore = 10.0;
    if (estimatedCost > inputs.budgetAmount) {
        feasibilityScore = Math.max(1.0, 10 - ((estimatedCost - inputs.budgetAmount) / inputs.budgetAmount) * 10);
    } else {
        feasibilityScore = Math.min(10.0, 7.5 + ((inputs.budgetAmount - estimatedCost) / inputs.budgetAmount) * 2.5);
    }
    feasibilityScore = parseFloat(feasibilityScore.toFixed(1));

    let verdict = `Highly feasible! Well within your $${inputs.budgetAmount} budget.`;
    if (feasibilityScore < 5.0) {
        verdict = `Over budget by $${(estimatedCost - inputs.budgetAmount).toFixed(2)}. Consider switching to the "Thrifty" profile or using the cost-saving substitutions below.`;
    } else if (feasibilityScore < 8.0) {
        verdict = `Fairly feasible. You're approaching your $${inputs.budgetAmount} limit. Watch out for impulse purchases.`;
    }

    // Recipe selection matrix
    let breakfast = { title: "Classic Oatmeal with Honey & Banana", time: "10m", difficulty: "Easy" };
    let lunch = { title: "Greek Chickpea Salad Cup", time: "15m", difficulty: "Easy" };
    let dinner = { title: "Garlic Herb Butter Chicken with Broccoli", time: "25m", difficulty: "Medium" };
    
    let substitutes = [
        "Buy generic store brands for grains and canned beans to save ~15%.",
        "Prep a double portion of lunch dressing to use throughout the week."
    ];
    
    let groceryList = [
        {
            category: "Produce",
            items: [
                `${servings * 0.5} heads of Broccoli`,
                `${servings} Bananas`,
                `${servings * 0.25} bags of Salad Greens`,
                "Garlic cloves (1 bulb)"
            ]
        },
        {
            category: "Protein & Dairy",
            items: [
                `${(servings * 150).toFixed(0)}g Chicken Breast`,
                "Butter (1 block)"
            ]
        },
        {
            category: "Pantry",
            items: [
                "Rolled Oats (1 bag)",
                "Canned Chickpeas (1-2 cans)",
                "Olive oil, honey, salt & pepper"
            ]
        }
    ];

    let cookingSteps = [
        {
            time: "Morning Prep",
            text: "Assemble Overnight Breakfast Oats",
            desc: "Add oats, water/milk, sliced bananas, and honey into a container. Shake and set aside or refrigerate.",
            meal: "prep"
        },
        {
            time: "12:00 PM",
            text: "Assemble Greek Chickpea Salad",
            desc: "Drain and rinse chickpeas. Toss with salad greens, olive oil, lemon juice, and a pinch of salt. Pack in container.",
            meal: "lunch"
        },
        {
            time: "6:00 PM",
            text: "Sear chicken and roast broccoli",
            desc: "Mince garlic. Sear seasoned chicken breast in a skillet with butter. Toss broccoli florets in chicken drippings and cook until tender.",
            meal: "dinner"
        },
        {
            time: "6:30 PM",
            text: "Fast Kitchen Sweep",
            desc: "Place pan in the sink with warm soapy water to soak. Wipe down cooking counters.",
            meal: "prep"
        }
    ];

    // Modify profiles based on Dietary preference
    if (diet === 'vegan') {
        breakfast = { title: "Chia Seed & Coconut Berry Pudding", time: "5m", difficulty: "Easy" };
        lunch = { title: "Avocado Quinoa Salad Bowl", time: "12m", difficulty: "Easy" };
        dinner = { title: "Spicy Chickpea & Coconut Sweet Potato Curry", time: "30m", difficulty: "Medium" };
        
        substitutes = [
            "Use bulk dry chickpeas instead of canned to cut legume costs in half.",
            "Use frozen mixed berries instead of fresh organic berries to save $3.00."
        ];
        
        groceryList = [
            {
                category: "Produce",
                items: [
                    `${servings} Sweet Potatoes`,
                    `${servings * 0.5} Avocados`,
                    "Spinach or kale (1 bag)",
                    "Onion & garlic"
                ]
            },
            {
                category: "Pantry",
                items: [
                    "Coconut Milk (1-2 cans)",
                    "Chia seeds & shredded coconut",
                    "Quinoa (1 bag)",
                    "Canned Chickpeas",
                    "Curry powder & olive oil"
                ]
            }
        ];
        
        cookingSteps = [
            {
                time: "Morning Prep",
                text: "Prep chia seed pudding & chop sweet potatoes",
                desc: "Whisk chia seeds and coconut milk together in a jar. Dice sweet potatoes to save time for dinner cook.",
                meal: "prep"
            },
            {
                time: "8:00 AM",
                text: "Enjoy Pudding with coconut flakes",
                desc: "Stir chia pudding, top with berries and coconut flakes. Eat.",
                meal: "breakfast"
            },
            {
                time: "12:30 PM",
                text: "Quinoa Salad Bowl Assembly",
                desc: "Boil quinoa (or use pre-cooked). Toss with diced avocado, spinach, olive oil, and lemon.",
                meal: "lunch"
            },
            {
                time: "6:00 PM",
                text: "Simmer Sweet Potato Curry",
                desc: "Sauté onions and garlic. Add sweet potatoes, curry powder, chickpeas, and coconut milk. Simmer until potatoes are soft (20 mins). Stir in spinach.",
                meal: "dinner"
            },
            {
                time: "6:40 PM",
                text: "Curry Cleanup",
                desc: "Wash the curry pot and bowls. Store leftovers for tomorrow.",
                meal: "prep"
            }
        ];
    } else if (diet === 'keto') {
        breakfast = { title: "Bacon & Spinach Omelette with Cheddar", time: "10m", difficulty: "Easy" };
        lunch = { title: "Keto Tuna Salad Lettuce Wraps", time: "10m", difficulty: "Easy" };
        dinner = { title: "Pan-Seared Salmon with Garlic Butter Asparagus", time: "20m", difficulty: "Medium" };
        
        substitutes = [
            "Use canned salmon or chicken breasts if fresh salmon fillets exceed your budget.",
            "Buy block cheddar cheese and shred it yourself to avoid anti-caking starch carbs and save $1.20."
        ];

        groceryList = [
            {
                category: "Protein & Seafood",
                items: [
                    `${servings} Eggs`,
                    `${servings * 2} slices of Bacon`,
                    `${servings} cans of Tuna in oil`,
                    `${servings * 150}g Salmon Fillets`
                ]
            },
            {
                category: "Produce & Dairy",
                items: [
                    "Fresh Spinach (1 bag)",
                    "Romaine lettuce heads (for wraps)",
                    "Asparagus (1 bunch)",
                    "Butter & Cheddar cheese"
                ]
            },
            {
                category: "Pantry",
                items: [
                    "Mayonnaise (high fat, sugar-free)",
                    "Avocado oil, salt & pepper"
                ]
            }
        ];

        cookingSteps = [
            {
                time: "8:00 AM",
                text: "Fry Bacon & Whisk Omelette",
                desc: "Cook bacon in a pan. Whisk eggs with spinach, pour into hot bacon grease, top with cheddar cheese, fold and serve.",
                meal: "breakfast"
            },
            {
                time: "1:00 PM",
                text: "Stir Tuna and Wrap in Romaine",
                desc: "Mix canned tuna with rich mayo, salt, and pepper. Scoop large spoonfuls into sturdy Romaine lettuce leaves.",
                meal: "lunch"
            },
            {
                time: "6:30 PM",
                text: "Sear Salmon and Sauté Asparagus",
                desc: "Sear salmon skin-side down in butter. Sauté asparagus spears in the same pan with garlic until bright green.",
                meal: "dinner"
            },
            {
                time: "7:00 PM",
                text: "Keto Pan Deglazing",
                desc: "Clean the fish skillet immediately with warm soapy water to prevent lingering odors.",
                meal: "prep"
            }
        ];
    } else if (diet === 'gluten-free') {
        breakfast = { title: "Gluten-Free Berry Waffles or Oats", time: "8m", difficulty: "Easy" };
        lunch = { title: "Turkey & Cheese Rollups with GF Crackers", time: "10m", difficulty: "Easy" };
        dinner = { title: "Beef and Vegetable Stir-Fry with Tamari Sauce", time: "20m", difficulty: "Medium" };

        substitutes = [
            "Ensure you purchase certified GF oats, as regular oats have high cross-contamination risks.",
            "Use Tamari or Coconut Aminos instead of standard soy sauce (which contains wheat)."
        ];

        groceryList = [
            {
                category: "Produce",
                items: [
                    "Bell Peppers & Snap Peas",
                    "Gluten-Free Oats or pre-made waffles",
                    "Fresh berries"
                ]
            },
            {
                category: "Meat & Deli",
                items: [
                    "Deli Turkey slices (verify GF)",
                    "Cheese slices",
                    `${servings * 150}g Beef sirloin strips`
                ]
            },
            {
                category: "Pantry & Condiments",
                items: [
                    "Gluten-Free Tamari Sauce",
                    "GF Crackers (e.g., almond flour based)",
                    "Sesame oil, honey, starch"
                ]
            }
        ];

        cookingSteps = [
            {
                time: "8:00 AM",
                text: "Prepare Waffles/Oats with Berries",
                desc: "Toast gluten-free waffles or microwave GF oats. Top with fresh berries and maple syrup.",
                meal: "breakfast"
            },
            {
                time: "12:00 PM",
                text: "Deli turkey wrap assembly",
                desc: "Roll deli turkey around cheese slices. Serve alongside crunchy gluten-free seed crackers.",
                meal: "lunch"
            },
            {
                time: "6:00 PM",
                text: "Stir-fry Beef and Veggies",
                desc: "Sauté beef sirloin strips in sesame oil. Toss in peppers and snap peas. Deglaze with gluten-free tamari sauce.",
                meal: "dinner"
            },
            {
                time: "6:30 PM",
                text: "Stir-fry cleanup",
                desc: "Wipe down grease splashes on the stovetop. Wash the stir-fry pan.",
                meal: "prep"
            }
        ];
    }

    // Adapt steps for "busy" day style by trimming steps or shortening times
    if (isBusy) {
        cookingSteps = cookingSteps.map(step => {
            if (step.meal === 'lunch') {
                return {
                    ...step,
                    time: "Pack Ahead (Morning)",
                    text: "Pack Lunch: " + step.text,
                    desc: "Hurry! Pack this quickly in a portable meal prep box for work."
                };
            }
            return step;
        });
    }

    return {
        breakfast,
        lunch,
        dinner,
        budget: {
            estimatedCost,
            feasibilityScore,
            verdict,
            substitutes
        },
        groceryList,
        cookingSteps
    };
}

// Start application when DOM is loaded
document.addEventListener('DOMContentLoaded', init);
