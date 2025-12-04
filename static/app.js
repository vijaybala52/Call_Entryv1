let currentCompanyId = null;
let currentMachineId = null;
let selectedContact = null;

document.addEventListener("DOMContentLoaded", initApp);

function initApp() {
    // Company search
    const companyInput = document.getElementById("companySearch");
    const suggestions = document.getElementById("companySuggestions");
    
    companyInput.addEventListener("input", debounce(async () => {
        const q = companyInput.value.trim();
        suggestions.innerHTML = "";
        if (q.length < 2) return;
        
        try {
            const res = await fetch(`/companies/search?q=${encodeURIComponent(q)}`);
            const data = await res.json();
            data.forEach(item => {
                const div = createSuggestionDiv(item);
                suggestions.appendChild(div);
            });
        } catch (error) {
            console.error("Search error:", error);
        }
    }, 300));

    // Event listeners
    setupEventListeners();
}

function createSuggestionDiv(item) {
    const div = document.createElement("div");
    div.textContent = item.label;
    div.addEventListener("click", () => {
        currentCompanyId = item.id;
        currentMachineId = null;
        selectedContact = null;
        document.getElementById("companySearch").value = item.label.split("|")[0].trim();
        document.getElementById("companySuggestions").innerHTML = "";
        loadCompanyOverview(item.id);
    });
    return div;
}

function setupEventListeners() {
    // Buttons
    document.getElementById("btnClear").addEventListener("click", clearAllDisplay);
    document.getElementById("btnNewContact").addEventListener("click", openNewContactModal);
    document.getElementById("nc_cancel").addEventListener("click", closeNewContactModal);
    document.getElementById("nc_save").addEventListener("click", saveNewContact);
    document.getElementById("btnNewTicket").addEventListener("click", createNewTicketRowForContact);
    document.getElementById("btnRepeat").addEventListener("click", repeatContactToTicket);
    document.getElementById("btnSaveTicket").addEventListener("click", saveLastTicketRow);
    document.getElementById("btnNewCompany").addEventListener("click", showNewCompanyModal);
    document.getElementById("nc_company_close").addEventListener("click", hideNewCompanyModal);
}

async function loadCompanyOverview(companyId) {
    try {
        const res = await fetch(`/company/${companyId}/overview`);
        const data = await res.json();
        fillCompanyDetails(data.company);
        fillMachineSummary(data.machines);
        fillCompanyContactsAll(data.contacts);
        clearTicketsOnly();
    } catch (error) {
        console.error("Load company error:", error);
        alert("Error loading company data");
    }
}

async function loadMachineDetails(machineId) {
    try {
        const res = await fetch(`/machine/${machineId}/details`);
        const data = await res.json();
        fillContactsFiltered(data.contacts);
        fillTickets(data.tickets);
    } catch (error) {
        console.error("Load machine error:", error);
    }
}

// Fill functions (same as original but with better error handling)
function fillCompanyDetails(c) {
    const set = (id, val) => document.getElementById(id).textContent = val || "-";
    set("cd_street", c.street);
    set("cd_city", c.city);
    set("cd_state", c.state);
    set("cd_pin", c.pin);
    set("cd_route", c.route);
    set("cd_zone", c.zone);
    set("cd_area", c.area);
    set("cd_cluster", c.cluster);
    set("cd_weekly_off", c.weekly_off);
    set("cd_working_hours", c.working_hours);
    set("cd_security", c.security);
}

function fillMachineSummary(ms) {
    const tbody = document.querySelector("#machine-summary-table tbody");
    tbody.innerHTML = "";
    ms.forEach((m, idx) => {
        const tr = document.createElement("tr");
        tr.innerHTML = `
            <td>${idx + 1}</td>
            <td>${m.last_ticket_no || ""}</td>
            <td class="link-cell">${m.mc_no}</td>
            <td>${m.model || ""}</td>
            <td>${m.status || ""}</td>
            <td>${m.start_dt}</td>
            <td>${m.end_dt}</td>
            <td>${m.service_type || ""}</td>
        `;
        tr.querySelector(".link-cell").addEventListener("click", () => {
            currentMachineId = m.id;
            loadMachineDetails(m.id);
        });
        tbody.appendChild(tr);
    });
}

function fillCompanyContactsAll(cs) {
    fillContactsTable(cs);
}

function fillContactsFiltered(cs) {
    fillContactsTable(cs);
}

function fillContactsTable(cs) {
    const tbody = document.querySelector("#contact-details tbody");
    tbody.innerHTML = "";
    cs.forEach((c, idx) => {
        const tr = buildContactRow(c, idx);
        tbody.appendChild(tr);
    });
    selectedContact = null;
}

function buildContactRow(c, idx) {
    const tr = document.createElement("tr");
    tr.innerHTML = `
        <td>${idx + 1}</td>
        <td>${c.name}</td>
        <td>${c.phone || ""}</td>
        <td>${c.email || ""}</td>
        <td>${c.designation || ""}</td>
    `;
    tr.addEventListener("click", () => selectContact(tr, c));
    return tr;
}

function selectContact(tr, contact) {
    document.querySelectorAll("#contact-details tbody tr").forEach(r => r.classList.remove("selected"));
    tr.classList.add("selected");
    selectedContact = contact;
}

function fillTickets(ts) {
    const tbody = document.querySelector("#ticket-table tbody");
    tbody.innerHTML = "";
    ts.forEach(t => {
        const tr = ticketRowFromData(t);
        tbody.appendChild(tr);
    });
    if (ts.length === 0) addEmptyTicketRow();
}

function ticketRowFromData(t) {
    const tr = document.createElement("tr");
    tr.innerHTML = `
        <td contenteditable="true">${t.ticket_no || ""}</td>
        <td contenteditable="true">${t.date || ""}</td>
        <td contenteditable="true">${t.start_time || ""}</td>
        <td contenteditable="true">${t.end_time || ""}</td>
        <td contenteditable="true">${t.log_by || ""}</td>
        <td contenteditable="true">${t.customer_name || ""}</td>
        <td contenteditable="true">${t.fault || ""}</td>
        <td contenteditable="true">${t.priority || ""}</td>
    `;
    return tr;
}

function addEmptyTicketRow() {
    const tbody = document.querySelector("#ticket-table tbody");
    const tr = document.createElement("tr");
    tr.innerHTML = `
        <td contenteditable="true"></td><td contenteditable="true"></td>
        <td contenteditable="true"></td><td contenteditable="true"></td>
        <td contenteditable="true"></td><td contenteditable="true"></td>
        <td contenteditable="true"></td><td contenteditable="true"></td>
    `;
    tbody.appendChild(tr);
}

function clearTicketsOnly() {
    document.querySelector("#ticket-table tbody").innerHTML = "";
}

// Modal functions
function openNewContactModal() {
    if (!currentCompanyId || !currentMachineId) {
        alert("Please select a company and machine first.");
        return;
    }
    document.getElementById("nc_name").value = "";
    document.getElementById("nc_phone").value = "";
    document.getElementById("nc_email").value = "";
    document.getElementById("nc_desig").value = "";
    document.getElementById("modalContact").classList.remove("hidden");
}

function closeNewContactModal() {
    document.getElementById("modalContact").classList.add("hidden");
}

async function saveNewContact() {
    const name = document.getElementById("nc_name").value.trim();
    if (!name) {
        alert("Name is required.");
        return;
    }

    const payload = {
        company_id: currentCompanyId,
        machine_id: currentMachineId,
        name,
        phone: document.getElementById("nc_phone").value.trim(),
        email: document.getElementById("nc_email").value.trim(),
        designation: document.getElementById("nc_desig").value.trim()
    };

    try {
        const res = await fetch("/contact", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload)
        });
        if (res.ok) {
            closeNewContactModal();
            loadMachineDetails(currentMachineId);
            alert("Contact saved successfully!");
        }
    } catch (error) {
        console.error("Save contact error:", error);
        alert("Error saving contact.");
    }
}

function showNewCompanyModal() {
    document.getElementById("modalCompany").classList.remove("hidden");
}

function hideNewCompanyModal() {
    document.getElementById("modalCompany").classList.add("hidden");
}

// Ticket functions
async function createNewTicketRowForContact() {
    if (!currentCompanyId || !currentMachineId) {
        alert("Select a company and machine first.");
        return;
    }
    if (!selectedContact) {
        alert("Click a Contact Person first.");
        return;
    }

    try {
        const res = await fetch("/ticket/new-number");
        const data = await res.json();
        const newNo = data.ticket_no;

        const tbody = document.querySelector("#ticket-table tbody");
        let target = findEmptyTicketRow();
        if (!target) {
            addEmptyTicketRow();
            target = tbody.lastElementChild;
        }

        target.cells[0].textContent = newNo;
        target.cells[5].textContent = selectedContact.name;
    } catch (error) {
        console.error("New ticket error:", error);
    }
}

function repeatContactToTicket() {
    if (!selectedContact) {
        alert("Click a Contact Person first.");
        return;
    }
    const tbody = document.querySelector("#ticket-table tbody");
    if (tbody.children.length === 0) {
        alert("No ticket rows yet. Create a ticket first.");
        return;
    }

    const firstRow = tbody.children[0];
    if (firstRow.cells[5].textContent.trim() === "") {
        firstRow.cells[5].textContent = selectedContact.name;
        return;
    }

    const newRow = firstRow.cloneNode(true);
    newRow.cells[1].textContent = "";
    newRow.cells[2].textContent = "";
    newRow.cells[3].textContent = "";
    newRow.cells[4].textContent = "";
    newRow.cells[6].textContent = "";
    newRow.cells[7].textContent = "";
    newRow.cells[5].textContent = selectedContact.name;
    tbody.appendChild(newRow);
}

async function saveLastTicketRow() {
    if (!currentCompanyId || !currentMachineId) {
        alert("Select a company and machine first.");
        return;
    }

    const tr = document.querySelector("#ticket-table tbody tr:last-child");
    const payload = {
        ticket_no: tr.cells[0].textContent.trim(),
        date: tr.cells[1].textContent.trim(),
        start_time: tr.cells[2].textContent.trim(),
        end_time: tr.cells[3].textContent.trim(),
        log_by: tr.cells[4].textContent.trim(),
        customer_name: tr.cells[5].textContent.trim(),
        fault: tr.cells[6].textContent.trim(),
        priority: tr.cells[7].textContent.trim(),
        company_id: currentCompanyId,
        machine_id: currentMachineId,
        contact_id: selectedContact ? selectedContact.id : null
    };

    if (!payload.ticket_no || !payload.customer_name) {
        alert("Ticket number and customer name are required.");
        return;
    }

    try {
        const res = await fetch("/ticket", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload)
        });
        if (res.ok) {
            alert("Ticket saved successfully!");
        }
    } catch (error) {
        console.error("Save ticket error:", error);
        alert("Error saving ticket.");
    }
}

function findEmptyTicketRow() {
    const tbody = document.querySelector("#ticket-table tbody");
    for (let tr of tbody.querySelectorAll("tr")) {
        const allEmpty = Array.from(tr.cells).every(td => td.textContent.trim() === "");
        if (allEmpty) return tr;
    }
    return null;
}

function clearAllDisplay() {
    currentCompanyId = null;
    currentMachineId = null;
    selectedContact = null;
    document.getElementById("companySearch").value = "";
    document.getElementById("companySuggestions").innerHTML = "";
    
    // Clear all displays
    ["cd_street","cd_city","cd_state","cd_pin","cd_route","cd_zone","cd_area","cd_cluster",
     "cd_weekly_off","cd_working_hours","cd_security"].forEach(id => {
        document.getElementById(id).textContent = "-";
    });
    
    document.querySelector("#machine-summary-table tbody").innerHTML = "";
    document.querySelector("#contact-details tbody").innerHTML = "";
    clearTicketsOnly();
}

// Utility functions
function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
}
