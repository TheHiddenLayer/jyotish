"""Re-export shim (plan C2): the former dignity_jaimini.py, split unchanged into dignity.py (JM §1-§5: lords,
dignities, relationships, drishti) and jaimini.py (JM §6-§9: chara karakas, arudhas, special lagnas, upagrahas and
their dump sub-objects). Every public and private name of both modules is re-bound here to the same object, so
`import dignity_jaimini as dj` keeps working for modules not yet moved to the split ones (strength_ext.py and its
tests). New code imports dignity / jaimini directly.
"""

import dignity as _dignity
import jaimini as _jaimini

for _mod in (_dignity, _jaimini):
    for _name, _value in vars(_mod).items():
        if not (_name.startswith("__") and _name.endswith("__")):
            globals()[_name] = _value
del _mod, _name, _value
