import schemathesis
from operator import itemgetter


@schemathesis.check
def check_sort_order(ctx, response, case):
    if case.method == "GET" and ( case.path == "/releases" or case.path == "/artists") and response.status_code == 200:
        response_data = response.json()
        
        if case.path == "/releases":
            sort_key = "title"
        else:
            sort_key = "name" 

        if response_data["items"] != sorted(response_data["items"], key=itemgetter(sort_key, "id")):
            raise AssertionError("Items are not sorted by name and id")
