from flask import Flask, render_template, jsonify, request
from flask_sqlalchemy import SQLAlchemy
from flask_cors import CORS
from sqlalchemy.orm import relationship
from datetime import datetime
import os

app = Flask(__name__)
CORS(app)  # Enable CORS for frontend requests

# MySQL Configuration - UPDATE THESE CREDENTIALS
app.config['SQLALCHEMY_DATABASE_URI'] = 'mysql+pymysql://root:root@localhost/call_entry'
app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False
app.config['SQLALCHEMY_ENGINE_OPTIONS'] = {'pool_pre_ping': True}
db = SQLAlchemy(app)

# Database Models
class Company(db.Model):
    __tablename__ = 'companies'
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(255), nullable=False)
    street = db.Column(db.String(255))
    city = db.Column(db.String(100))
    state = db.Column(db.String(50))
    pin = db.Column(db.String(20))
    route = db.Column(db.String(50))
    zone = db.Column(db.String(50))
    area = db.Column(db.String(50))
    cluster = db.Column(db.String(50))
    weekly_off = db.Column(db.String(50))
    working_hours = db.Column(db.String(50))
    security = db.Column(db.String(255))

class Machine(db.Model):
    __tablename__ = 'machines'
    id = db.Column(db.Integer, primary_key=True)
    company_id = db.Column(db.Integer, db.ForeignKey('companies.id'), nullable=False)
    mc_no = db.Column(db.String(50), nullable=False)
    model = db.Column(db.String(100))
    status = db.Column(db.String(50))
    service_type = db.Column(db.String(100))
    start_dt = db.Column(db.Date)
    end_dt = db.Column(db.Date)

class Contact(db.Model):
    __tablename__ = 'contacts'
    id = db.Column(db.Integer, primary_key=True)
    company_id = db.Column(db.Integer, db.ForeignKey('companies.id'), nullable=False)
    machine_id = db.Column(db.Integer, db.ForeignKey('machines.id'), nullable=False)
    name = db.Column(db.String(255), nullable=False)
    phone = db.Column(db.String(50))
    email = db.Column(db.String(255))
    designation = db.Column(db.String(100))

class Ticket(db.Model):
    __tablename__ = 'tickets'
    id = db.Column(db.Integer, primary_key=True)
    ticket_no = db.Column(db.Integer, nullable=False)
    company_id = db.Column(db.Integer, db.ForeignKey('companies.id'), nullable=False)
    machine_id = db.Column(db.Integer, db.ForeignKey('machines.id'), nullable=False)
    contact_id = db.Column(db.Integer, db.ForeignKey('contacts.id'))
    date = db.Column(db.Date)
    start_time = db.Column(db.String(20))
    end_time = db.Column(db.String(20))
    log_by = db.Column(db.String(50))
    customer_name = db.Column(db.String(255))
    fault = db.Column(db.Text)
    priority = db.Column(db.String(20))
    status = db.Column(db.String(20), default='open')

def next_ticket_no():
    latest = db.session.query(db.func.max(Ticket.ticket_no)).scalar()
    return (latest or 999) + 1

# Routes
@app.route("/")
def index():
    return render_template("index.html")

@app.route("/companies/search")
def company_search():
    q = (request.args.get("q") or "").lower()
    if len(q) < 2:
        return jsonify([])
    companies = Company.query.filter(Company.name.ilike(f"{q}%")).limit(10).all()
    result = []
    for c in companies:
        label = f"{c.name} | Zone {c.zone} | Area {c.area} | Route {c.route} | Cluster {c.cluster}"
        result.append({"id": c.id, "label": label})
    return jsonify(result)

@app.route("/company/<int:company_id>/overview")
def company_overview(company_id):
    c = Company.query.get_or_404(company_id)
    ms = Machine.query.filter_by(company_id=company_id).all()
    
    machines_data = []
    for m in ms:
        last_ticket = Ticket.query.filter_by(machine_id=m.id).order_by(Ticket.ticket_no.desc()).first()
        machines_data.append({
            "id": m.id,
            "mc_no": m.mc_no,
            "model": m.model,
            "status": m.status,
            "service_type": m.service_type,
            "start_dt": m.start_dt.isoformat() if m.start_dt else "",
            "end_dt": m.end_dt.isoformat() if m.end_dt else "",
            "last_ticket_no": last_ticket.ticket_no if last_ticket else ""
        })
    
    contacts = Contact.query.filter_by(company_id=company_id).all()
    contacts_data = [{"id": cnt.id, "company_id": cnt.company_id, "machine_id": cnt.machine_id,
                      "name": cnt.name, "phone": cnt.phone, "email": cnt.email, 
                      "designation": cnt.designation} for cnt in contacts]

    company_data = {
        "id": c.id, "name": c.name, "street": c.street, "city": c.city, "state": c.state,
        "pin": c.pin, "route": c.route, "zone": c.zone, "area": c.area, "cluster": c.cluster,
        "weekly_off": c.weekly_off, "working_hours": c.working_hours, "security": c.security
    }
    return jsonify({"company": company_data, "machines": machines_data, "contacts": contacts_data})

@app.route("/machine/<int:machine_id>/details")
def machine_details(machine_id):
    contacts = Contact.query.filter_by(machine_id=machine_id).all()
    tickets = Ticket.query.filter_by(machine_id=machine_id).order_by(Ticket.ticket_no.desc()).all()
    
    contacts_data = [{"id": c.id, "company_id": c.company_id, "machine_id": c.machine_id,
                      "name": c.name, "phone": c.phone, "email": c.email, 
                      "designation": c.designation} for c in contacts]
    
    tickets_data = [{"id": t.id, "ticket_no": t.ticket_no, 
                     "date": t.date.isoformat() if t.date else "",
                     "start_time": t.start_time, "end_time": t.end_time, 
                     "log_by": t.log_by, "customer_name": t.customer_name, 
                     "fault": t.fault, "priority": t.priority} for t in tickets]

    return jsonify({"contacts": contacts_data, "tickets": tickets_data})

@app.route("/contact", methods=["POST"])
def add_contact():
    data = request.json
    contact = Contact(
        company_id=data['company_id'],
        machine_id=data['machine_id'],
        name=data['name'],
        phone=data.get('phone', ''),
        email=data.get('email', ''),
        designation=data.get('designation', '')
    )
    db.session.add(contact)
    db.session.commit()
    return jsonify({"id": contact.id, **data}), 201

@app.route("/ticket/new-number", methods=["GET"])
def get_new_ticket_no():
    return jsonify({"ticket_no": next_ticket_no()})

@app.route("/ticket", methods=["POST"])
def save_ticket():
    data = request.json
    ticket_date = None
    if data.get('date'):
        try:
            ticket_date = datetime.strptime(data['date'], "%Y-%m-%d").date()
        except:
            pass
    
    ticket = Ticket(
        ticket_no=int(data['ticket_no']),
        company_id=data['company_id'],
        machine_id=data['machine_id'],
        contact_id=data.get('contact_id'),
        date=ticket_date,
        start_time=data.get('start_time'),
        end_time=data.get('end_time'),
        log_by=data.get('log_by'),
        customer_name=data.get('customer_name'),
        fault=data.get('fault'),
        priority=data.get('priority'),
        status='open'
    )
    db.session.add(ticket)
    db.session.commit()
    return jsonify({"status": "ok", "id": ticket.id})

if __name__ == "__main__":
    with app.app_context():
        db.create_all()
    app.run(debug=True, host='0.0.0.0', port=5000)
