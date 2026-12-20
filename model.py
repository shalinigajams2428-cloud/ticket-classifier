
def classify_ticket(message):

    if "hacked" in message.lower():
        return "security"

    elif "login" in message.lower():
        return "Technical"

    else:
        return "General"


print(classify_ticket("My account is hacked"))
print(classify_ticket("I cannot login"))
print(classify_ticket("Hello"))
