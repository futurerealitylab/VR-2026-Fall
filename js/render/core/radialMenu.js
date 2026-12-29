import { right_controller_trigger } from '../../util/input_event_handler.js';
import * as cg from './cg.js';

export function RadialMenu(parent, items, options={})
{
    let radius = options.radius ?? 1;
    let itemSize = options.itemSize ?? .018;
    let labelSize = options.labelSize ?? 1;
    let deadZone = options.deadZone ?? 30; //pixels before a slice is chosen
    
    let numItems = items.length;
    let angle = i => Math.PI / 2 - 2 * Math.PI * i / numItems;

    let isOpen = false;
    let anchor = [0,0,0]; //where the menu is anchored in space
    let openedAt = 0;

    let root = parent.add().scale(0); //scale of 0 hides the menu
    let radial = root.add();

    radial.add('ringZ').scale(radius).color(.8,.8,.8).dull();
    radial.add('sphere').scale(.2*radius,.2*radius,.004).color(.8,.8,.8).dull();
    radial.add('diskZ').scale(radius).color(.8,.8,.8).dull();

    labelSize = labelSize * radius;
    let slots = items.map((item, i) => {
        let slot = radial.add().move(radius * Math.cos(angle(i)),
                                    radius * Math.sin(angle(i)), 0);
        let preview = radial.add(item.form).move(radius*.8 * Math.cos(angle(i)),
                                    radius*.8 * Math.sin(angle(i)),0).scale(.05 * radius);
        let label = item.label;
        preview.addText(label).move(-label.length * labelSize / 2 ,0,0).scale(labelSize);
    });


    //Actions
    this.open = (position) =>
    {
        anchor = position.slice();
        isOpen = true;
    }

    this.close = () =>
    {
        isOpen = false;
        root.scale(0);
    }

    this.update = hover =>
    {
        if(!isOpen)
        {
            return;
        }

        root.identity().move(anchor).scale(1);
        radial.identity().faceViewer();
    }

}