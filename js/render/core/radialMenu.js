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
    let pointer = radial.add('cube').color(1,.5,.2).scale(0);

    /*
    labelSize = labelSize * radius;
    let slots = items.map((item, i) => {
        let slot = radial.add().move(radius * Math.cos(angle(i)),
                                    radius * Math.sin(angle(i)), 0);
        let preview = radial.add(item.form).move(radius*.8 * Math.cos(angle(i)),
                                    radius*.8 * Math.sin(angle(i)),0).scale(.05 * radius);
        let label = item.label;
        preview.addText(label).move(-label.length * labelSize / 2 ,0,0).scale(labelSize);
    });*/

    let textScale = .05 * radius * labelSize;
    let slots = items.map((item,i) => {
        let x = .8 * radius * Math.cos(angle(i));
        let y = .8 * radius * Math.sin(angle(i));
        let color = [1,1,1];
        if(item.color != null)
        {
            color = item.color;
        }

        let menuModel = radial.add(item.form).move(x,y,0).scale(.05*radius).color(color);
        let menuText = radial.addText(item.label)
            .move(x-item.label.length * textScale /2, y - .07 * radius, .02 * radius).scale(textScale);
        return {menuModel, menuText, x, y, color};
    });


    //Actions
    this.open = (position) =>
    {
        anchor = position.slice(); //freeze the menu at this position
        isOpen = true;
    }

    
    this.close = () =>
    {
        isOpen = false;
        root.scale(0);
    }

    this.pickSector = (dx,dy) =>
    {
        if(numItems == 0 || dx*dx + dy*dy < deadZone*deadZone)
        {
            return -1;
        }
        else
        {
            let a = Math.atan2(-dy,dx); 
            //drag straight up is a = pi/2 so i=0 which is the first element in the menu
            let i = Math.round((Math.PI/2 - a) / (2 * Math.PI / numItems));
            return (i % numItems + numItems) % numItems; 
        }
    }

    this.update = hover =>
    {
        //hover is the index of the current selection
        if(!isOpen)
        {
            return;
        }

        root.identity().move(anchor).scale(1);
        radial.identity().faceViewer(); //face the headset
        
        if(hover >= 0 && hover < numItems)
        {
            pointer.identity().turnZ(angle(hover)).move(radius * .35, 0,0).scale(radius * .3, .0025, .0025);
        }
        else
        {
            pointer.identity().scale(0);
        }

        //Loop through all slots and recolor if hovered
        slots.forEach((slot, index) => {
            let size = .05 * radius;
            let color = slot.color;
            if(index == hover)
            {
                size = .075* radius;
                color = [0,0,.8];
            }
            slot.menuModel.identity().move(slot.x, slot.y, 0).scale(size);
            slot.menuText.color(color);
        });
    }

}