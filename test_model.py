
from model import classify_ticket

def test_security():
    assert classify_ticket("My account is hacked") == "Security"

def test_technical():
    assert classify_ticket("I cannot login") == "Technical"

def test_general():
    assert classify_ticket("Hello") == "General"

  